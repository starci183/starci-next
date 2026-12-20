import { createHash } from "node:crypto"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { fakeIds, mock } from "@starci/jest-preset"
import { LAB_MANIFEST_YAML } from "@tests/fixtures/builders/lab-manifest.builder"
import { writeConfig } from "./device-settings.adapter"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import { jsonOf } from "./json.mapper"
import { labManifestOf, type LabManifest } from "./lab-manifest.policy"
import { fetchDiffRung, fetchResetRung, RESET_TO_MUTATION, RUNG_QUERY } from "./lab-rung.client"
import type { CliIo, FetchAnswer, FetchInit } from "./relay-client.contracts"
import { readQueue, writeQueue } from "./upload-queue.adapter"

const CLIENT: unique symbol = Symbol("relay-client.lab-rung-client")
const client = { fetchDiffRung, fetchResetRung }

const build = async (): Promise<typeof client> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: CLIENT, useFactory: () => client }],
    }).compile()
    return moduleRef.get<typeof client>(CLIENT)
}

const manifestOf = (): LabManifest => {
    const read = labManifestOf(LAB_MANIFEST_YAML)
    if (read.kind !== "read") throw new RelayClientError({ code: RelayClientErrorCode.UnsafePath })
    return read.manifest
}

const LEARNER_FILE = "services/orders/src/checkout.ts"
const CONTENT = "export const checkout = () => 'fixed'\n"
const sha256Of = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex")

/** A rung as StarCi serves it; `overrides` bend one field to prove the check. */
const rungOf = (tag: string, overrides: Readonly<Record<string, unknown>> = {}): Record<string, unknown> => ({
    kind: `rung:${tag}`,
    tag,
    path: LEARNER_FILE,
    content: CONTENT,
    sha256: sha256Of(CONTENT),
    ...overrides,
})

interface Seen {
    readonly url: string
    readonly authorization: string | undefined
    readonly query: string
    readonly variables: unknown
}

/** A paired machine whose StarCi answers each GraphQL call through `door`. */
const machineOf = (home: string, door: (seen: Seen) => FetchAnswer, paired = true) => {
    const env = { STARCI_NEXT_HOME: home, STARCI_NEXT_MANIFEST_KEY: "spec-manifest-key" }
    if (paired) writeConfig(env, { baseUrl: "https://app.test", deviceToken: "device-token" })
    const calls: Array<Seen> = []
    const fetcher = (url: string, init: FetchInit): Promise<FetchAnswer> => {
        const read = jsonOf(init.body)
        const body = read.kind === "read" && typeof read.value === "object" && read.value !== null ? read.value : {}
        const seen: Seen = {
            url,
            authorization: init.headers["authorization"],
            query: "query" in body && typeof body.query === "string" ? body.query : "",
            variables: "variables" in body ? body.variables : null,
        }
        calls.push(seen)
        return Promise.resolve(door(seen))
    }
    const io = mock<CliIo>({ env, fetch: fetcher, ids: () => fakeIds("ab").next() })
    return { io, calls, env }
}

const data = (field: string, value: unknown): FetchAnswer => ({
    status: 200,
    text: JSON.stringify({ data: { [field]: value } }),
})

/** A fresh temp home per test, removed after it; read it with the getter this answers. */
const useTempHome = (): (() => string) => {
    const state = { home: "" }
    beforeEach(() => {
        state.home = mkdtempSync(join(tmpdir(), "starci-lab-rung-"))
    })
    afterEach(() => {
        rmSync(state.home, { recursive: true, force: true })
    })
    return () => state.home
}

describe("lab diff rungs", () => {
    const home = useTempHome()

    it("asks for a diff rung with the device token and answers it once its hash checks out", async () => {
        const rungs = await build()
        const machine = machineOf(home(), () => data("relayLabRung", rungOf("c1-fix")))

        const fetched = await rungs.fetchDiffRung(machine.io, manifestOf(), "out-of-stock", "c1-fix")

        expect(fetched).toEqual({ kind: "rung", rung: { tag: "c1-fix", path: LEARNER_FILE, content: CONTENT } })
        expect(machine.calls).toEqual([
            {
                url: "https://app.test/graphql",
                authorization: "Bearer device-token",
                query: RUNG_QUERY,
                variables: { input: { lessonId: "saga-compensation", caseId: "out-of-stock", tag: "c1-fix" } },
            },
        ])
    })

    it("sends the waiting queue before it asks, so a green run is recorded first", async () => {
        const rungs = await build()
        const machine = machineOf(home(), (seen) =>
            seen.query === RUNG_QUERY ? data("relayLabRung", rungOf("c1-fix")) : data("relayLabCaseResult", { ok: true }),
        )
        writeQueue(machine.env, [{ mutation: "relayLabCaseResult", input: { eventId: "e-1" } }])

        const fetched = await rungs.fetchDiffRung(machine.io, manifestOf(), "out-of-stock", "c1-fix")

        expect(fetched.kind).toBe("rung")
        expect(machine.calls).toHaveLength(2)
        expect(machine.calls[1]?.query).toBe(RUNG_QUERY)
        expect(readQueue(machine.env)).toEqual([])
    })

    it("treats a rung whose tag, kind, path, content or hash does not match as a mismatch", async () => {
        const rungs = await build()
        const bent: ReadonlyArray<Readonly<Record<string, unknown>>> = [
            { tag: "c2-other" },
            { kind: "rung:c2-other" },
            { path: "services/orders/src/other.ts" },
            { content: 7 },
            { sha256: "0".repeat(64) },
        ]

        const answers = await Promise.all(
            bent.map((overrides, index) => {
                const folder = join(home(), `m${index}`)
                const machine = machineOf(folder, () => data("relayLabRung", rungOf("c1-fix", overrides)))
                return rungs.fetchDiffRung(machine.io, manifestOf(), "out-of-stock", "c1-fix")
            }),
        )
        const notRecord = machineOf(join(home(), "nr"), () => data("relayLabRung", "not a rung"))
        answers.push(await rungs.fetchDiffRung(notRecord.io, manifestOf(), "out-of-stock", "c1-fix"))

        answers.forEach((answer) => {
            expect(answer).toEqual({ kind: "refused", code: "RELAY_RUNG_MISMATCH", status: 200 })
        })
    })

})

describe("lab rung refusals and resets", () => {
    const home = useTempHome()

    it("passes StarCi's refusal through with its stable code", async () => {
        const rungs = await build()
        const machine = machineOf(home(), () => ({
            status: 200,
            text: JSON.stringify({ errors: [{ message: "locked", extensions: { code: "COURSE_RUNG_LOCKED" } }] }),
        }))

        const fetched = await rungs.fetchDiffRung(machine.io, manifestOf(), "out-of-stock", "c1-fix")

        expect(fetched).toMatchObject({ kind: "refused", code: "COURSE_RUNG_LOCKED" })
    })

    it("fetches nothing on a machine that is not paired", async () => {
        const rungs = await build()
        const machine = machineOf(home(), () => data("relayLabRung", rungOf("c1-fix")), false)

        const fetched = await rungs.fetchDiffRung(machine.io, manifestOf(), "out-of-stock", "c1-fix")

        expect(fetched).toEqual({ kind: "unpaired", line: "This machine is not paired. Run starci-relay login." })
        expect(machine.calls).toEqual([])
    })

    it("records a reset under a fresh event id and the lab's task, and answers the case's own rung", async () => {
        const rungs = await build()
        const machine = machineOf(home(), () => data("relayLabCaseResetTo", rungOf("c1-fix")))

        const fetched = await rungs.fetchResetRung(machine.io, manifestOf(), "c1-fix", {
            type: "case.reset",
            lessonId: "saga-compensation",
            caseId: "out-of-stock",
            stashedBranch: "starci/stash-1",
            at: "2026-03-04T05:06:07.000Z",
        })

        expect(fetched.kind).toBe("rung")
        expect(machine.calls[0]?.query).toBe(RESET_TO_MUTATION)
        expect(machine.calls[0]?.variables).toEqual({
            input: {
                eventId: fakeIds("ab").next(),
                taskId: "course:shop-giay/saga-compensation",
                lessonId: "saga-compensation",
                caseId: "out-of-stock",
                stashedBranch: "starci/stash-1",
                at: "2026-03-04T05:06:07.000Z",
            },
        })
    })
})

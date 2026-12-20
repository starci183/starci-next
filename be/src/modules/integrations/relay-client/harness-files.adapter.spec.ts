import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import {
    envFileNames,
    HARNESS_STATE_FILE,
    harnessRootOf,
    ignoreEnvFile,
    readHarnessState,
    writeHarnessState,
} from "./harness-files.adapter"
import { harnessStateOf } from "./harness.policy"
import type { HarnessState } from "./harness.contracts"

const ADAPTER: unique symbol = Symbol("relay-client.harness-files-adapter")
const adapter = { envFileNames, harnessRootOf, ignoreEnvFile, readHarnessState, writeHarnessState }

const build = async (): Promise<typeof adapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: ADAPTER, useFactory: () => adapter }],
    }).compile()
    return moduleRef.get<typeof adapter>(ADAPTER)
}

const stateOf = (buildId: string): HarnessState => {
    const state = harnessStateOf({
        buildId,
        dir: "source",
        install: "npm ci",
        e2e: "npm run e2e",
        report: "e2e/reports/junit.xml",
        keys: [{ id: "llm", anyOf: ["MODEL_KEY_A"] }],
        stages: [{ id: "s1-loop", e2e: ["loop-calls-tool"] }],
        commit: "c".repeat(40),
        sha256: "e".repeat(64),
    })
    if (state === null) throw new RelayClientError({ code: RelayClientErrorCode.UnsafePath })
    return state
}

describe("harness files", () => {
    let root: string

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), "starci-harness-files-"))
    })

    afterEach(() => {
        rmSync(root, { recursive: true, force: true })
    })

    it("reads back the state it wrote, and nothing when the marker is missing or unreadable", async () => {
        const files = await build()
        const state = stateOf("agent-cli")

        expect(files.readHarnessState(root)).toBeNull()
        files.writeHarnessState(root, state)
        expect(readFileSync(join(root, HARNESS_STATE_FILE), "utf8").endsWith("}\n")).toBe(true)
        expect(files.readHarnessState(root)).toEqual(state)

        writeFileSync(join(root, HARNESS_STATE_FILE), "{ not json", "utf8")
        expect(files.readHarnessState(root)).toBeNull()
    })

    it("finds the build folder in the current folder first, then in ./<build>, and none when neither holds it", async () => {
        const files = await build()

        expect(files.harnessRootOf(root, "agent-cli")).toBeNull()

        const nested = join(root, "agent-cli")
        mkdirSync(nested)
        files.writeHarnessState(nested, stateOf("agent-cli"))
        expect(files.harnessRootOf(root, "agent-cli")).toBe(nested)

        files.writeHarnessState(root, stateOf("agent-cli"))
        expect(files.harnessRootOf(root, "agent-cli")).toBe(root)
        expect(files.harnessRootOf(root, "other-build")).toBeNull()
    })

    it("names the variables the .env defines and none without a .env", async () => {
        const files = await build()

        expect(files.envFileNames(root)).toEqual([])
        writeFileSync(join(root, ".env"), "MODEL_KEY_A=secret\nexport MODEL_KEY_B = other\nEMPTY=\n# note\n", "utf8")
        expect(files.envFileNames(root)).toEqual(["MODEL_KEY_A", "MODEL_KEY_B"])
    })

    it("adds .env to the .gitignore once, on its own line", async () => {
        const files = await build()

        files.ignoreEnvFile(root)
        expect(readFileSync(join(root, ".gitignore"), "utf8")).toBe(".env\n")
        files.ignoreEnvFile(root)
        expect(readFileSync(join(root, ".gitignore"), "utf8")).toBe(".env\n")

        writeFileSync(join(root, ".gitignore"), "dist", "utf8")
        files.ignoreEnvFile(root)
        expect(readFileSync(join(root, ".gitignore"), "utf8")).toBe("dist\n.env\n")
    })

    it("leaves a .gitignore that already ignores every .env file alone", async () => {
        const files = await build()
        writeFileSync(join(root, ".gitignore"), "node_modules\n/.env*\n", "utf8")

        files.ignoreEnvFile(root)

        expect(readFileSync(join(root, ".gitignore"), "utf8")).toBe("node_modules\n/.env*\n")
    })
})

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { LAB_MANIFEST_YAML } from "@tests/fixtures/builders/lab-manifest.builder"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import { jsonOf } from "./json.mapper"
import { labManifestOf, type LabManifest } from "./lab-manifest.policy"
import {
    clearLabFolder,
    conceptGraphPathOf,
    labRootOf,
    labWorkspaceOf,
    readBootedFolder,
    readHintLedger,
    readLabCaseEvents,
    readLabFolder,
    readLabReport,
    readTextFile,
    withScratchFiles,
    writeBootedFolder,
    writeHintLedger,
    writeLabFile,
    writeLabFolder,
} from "./lab-workspace.adapter"

const ADAPTER: unique symbol = Symbol("relay-client.lab-workspace-adapter")
const adapter = {
    clearLabFolder,
    conceptGraphPathOf,
    labRootOf,
    labWorkspaceOf,
    readBootedFolder,
    readHintLedger,
    readLabCaseEvents,
    readLabFolder,
    readLabReport,
    readTextFile,
    withScratchFiles,
    writeBootedFolder,
    writeHintLedger,
    writeLabFile,
    writeLabFolder,
}

const build = async (): Promise<typeof adapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: ADAPTER, useFactory: () => adapter }],
    }).compile()
    return moduleRef.get<typeof adapter>(ADAPTER)
}

const manifestOf = (): LabManifest => {
    const read = labManifestOf(LAB_MANIFEST_YAML)
    if (read.kind !== "read") throw new RelayClientError({ code: RelayClientErrorCode.UnsafePath })
    return read.manifest
}

/** A fresh temp folder per test, removed after it; read it with the getter this answers. */
const useTempRoot = (): (() => string) => {
    const state = { root: "" }
    beforeEach(() => {
        state.root = mkdtempSync(join(tmpdir(), "starci-lab-ws-"))
    })
    afterEach(() => {
        rmSync(state.root, { recursive: true, force: true })
    })
    return () => state.root
}

describe("lab workspace: finding the lab", () => {
    const root = useTempRoot()

    it("finds the lab from a sub-folder and parses its manifest", async () => {
        const workspace = await build()
        const lab = join(root(), "lab")
        const deep = join(lab, "services", "orders")
        mkdirSync(deep, { recursive: true })
        writeFileSync(join(lab, "starci-lab.yaml"), LAB_MANIFEST_YAML, "utf8")

        expect(workspace.labRootOf(deep)).toBe(lab)
        expect(workspace.labWorkspaceOf(deep)).toMatchObject({
            kind: "found",
            root: lab,
            manifest: { lab: "shop-giay", lessonId: "saga-compensation" },
        })
    })

    it("answers no lab outside any lab, and the problems of a manifest that does not parse", async () => {
        const workspace = await build()

        expect(workspace.labWorkspaceOf(root())).toEqual({ kind: "no-lab" })
        writeFileSync(join(root(), "starci-lab.yaml"), "schema: nothing-we-know\n", "utf8")
        const read = workspace.labWorkspaceOf(root())

        expect(read.kind).toBe("invalid")
        expect(read.kind === "invalid" ? read.problems.length : 0).toBeGreaterThan(0)
    })

    it("stops looking after twelve folders up", async () => {
        const workspace = await build()
        const segments = Array.from({ length: 13 }, (_, index) => `d${index}`)
        const deep = join(root(), ...segments)
        mkdirSync(deep, { recursive: true })
        writeFileSync(join(root(), "starci-lab.yaml"), LAB_MANIFEST_YAML, "utf8")

        expect(workspace.labRootOf(join(root(), ...segments.slice(0, 11)))).toBe(root())
        expect(workspace.labRootOf(deep)).toBeNull()
    })

})

describe("lab workspace: reports and machine records", () => {
    const root = useTempRoot()

    it("reads the last JUnit report with its time, and none before a run", async () => {
        const workspace = await build()
        const manifest = manifestOf()

        expect(workspace.readLabReport(root(), manifest)).toBeNull()
        mkdirSync(join(root(), "reports"))
        writeFileSync(join(root(), "reports", "junit.xml"), "<testsuites/>", "utf8")
        const at = new Date("2026-03-04T05:06:07.000Z")
        utimesSync(join(root(), "reports", "junit.xml"), at, at)

        expect(workspace.readLabReport(root(), manifest)).toEqual({ xml: "<testsuites/>", writtenAt: at.toISOString() })
    })

    it("reads the case timeline of this run only, never one an earlier run left", async () => {
        const workspace = await build()
        const manifest = manifestOf()
        const path = join(root(), "reports", "case-events.json")

        expect(workspace.readLabCaseEvents(root(), manifest, new Date(0))).toBeNull()
        mkdirSync(join(root(), "reports"))
        writeFileSync(path, "[]", "utf8")
        const at = new Date("2026-03-04T05:06:07.000Z")
        utimesSync(path, at, at)

        expect(workspace.readLabCaseEvents(root(), manifest, new Date("2026-03-04T05:00:00.000Z"))).toBe("[]")
        expect(workspace.readLabCaseEvents(root(), manifest, new Date("2026-03-04T06:00:00.000Z"))).toBeNull()
    })

    it("records the chosen and the booted folder of a lab apart, and forgets the chosen one", async () => {
        const workspace = await build()
        const env = { STARCI_NEXT_HOME: join(root(), "settings") }

        expect(workspace.readLabFolder(env, "shop", "saga")).toBeNull()
        workspace.writeLabFolder(env, "shop", "saga", "/work/saga")
        workspace.writeBootedFolder(env, "shop", "saga", "/work/booted")

        expect(workspace.readLabFolder(env, "shop", "saga")).toBe("/work/saga")
        expect(workspace.readBootedFolder(env, "shop", "saga")).toBe("/work/booted")
        expect(existsSync(join(root(), "settings", "labs", "shop", "saga", "folder.json"))).toBe(true)

        workspace.clearLabFolder(env, "shop", "saga")
        expect(workspace.readLabFolder(env, "shop", "saga")).toBeNull()
        expect(workspace.readBootedFolder(env, "shop", "saga")).toBe("/work/booted")
    })

    it("reads a folder record without a dir as none", async () => {
        const workspace = await build()
        const env = { STARCI_NEXT_HOME: root() }
        const folder = join(root(), "labs", "shop", "saga")
        mkdirSync(folder, { recursive: true })
        writeFileSync(join(folder, "folder.json"), JSON.stringify({ dir: 7 }), "utf8")

        expect(workspace.readLabFolder(env, "shop", "saga")).toBeNull()
    })

})

describe("lab workspace: hints, concepts and scratch files", () => {
    const root = useTempRoot()

    it("keeps the hint ledger beside the config and drops entries that are not whole numbers", async () => {
        const workspace = await build()
        const env = { STARCI_NEXT_HOME: root() }
        const manifest = manifestOf()

        expect(workspace.readHintLedger(env, manifest)).toEqual({})
        workspace.writeHintLedger(env, manifest, { "out-of-stock": 2 }, "2026-03-04T05:06:07.000Z")
        const path = join(root(), "labs", "shop-giay", "saga-compensation", "hints.json")
        expect(jsonOf(readFileSync(path, "utf8"))).toEqual({
            kind: "read",
            value: {
            lab: "shop-giay",
            lessonId: "saga-compensation",
            opened: { "out-of-stock": 2 },
            at: "2026-03-04T05:06:07.000Z",
            },
        })
        expect(workspace.readHintLedger(env, manifest)).toEqual({ "out-of-stock": 2 })

        writeFileSync(path, JSON.stringify({ opened: { a: 1, b: 1.5, c: "2" } }), "utf8")
        expect(workspace.readHintLedger(env, manifest)).toEqual({ a: 1 })
        writeFileSync(path, JSON.stringify({ opened: [] }), "utf8")
        expect(workspace.readHintLedger(env, manifest)).toEqual({})
        writeFileSync(path, "not json", "utf8")
        expect(workspace.readHintLedger(env, manifest)).toEqual({})
    })

    it("finds the concept graph given on the command line or in .starci, and none when it is missing", async () => {
        const workspace = await build()

        expect(workspace.conceptGraphPathOf(root(), undefined, root())).toBeNull()
        mkdirSync(join(root(), ".starci"))
        writeFileSync(join(root(), ".starci", "concepts.yaml"), "nodes: []", "utf8")
        writeFileSync(join(root(), "mine.yaml"), "nodes: []", "utf8")

        expect(workspace.conceptGraphPathOf(root(), undefined, root())).toBe(join(root(), ".starci", "concepts.yaml"))
        expect(workspace.conceptGraphPathOf(root(), "mine.yaml", root())).toBe(join(root(), "mine.yaml"))
        expect(workspace.conceptGraphPathOf(root(), "other.yaml", root())).toBeNull()
        expect(workspace.readTextFile(join(root(), "mine.yaml"))).toBe("nodes: []")
        expect(workspace.readTextFile(join(root(), "other.yaml"))).toBeNull()
    })

    it("runs work over scratch files and removes them even when the work fails", async () => {
        const workspace = await build()
        let seen = ""

        const text = await workspace.withScratchFiles([{ name: "a.txt", content: "rung a" }], (dir) => {
            seen = dir
            return Promise.resolve(readFileSync(join(dir, "a.txt"), "utf8"))
        })
        expect(text).toBe("rung a")
        expect(existsSync(seen)).toBe(false)

        await expect(
            workspace.withScratchFiles([], (dir) => {
                seen = dir
                return Promise.reject(new RelayClientError({ code: RelayClientErrorCode.UnsafePath }))
            }),
        ).rejects.toBeInstanceOf(RelayClientError)
        expect(existsSync(seen)).toBe(false)
    })

    it("writes a served rung over the learner file, making its folders", async () => {
        const workspace = await build()

        workspace.writeLabFile(root(), "services/orders/app/checkout.txt", "export {}\n")

        expect(readFileSync(join(root(), "services", "orders", "app", "checkout.txt"), "utf8")).toBe("export {}\n")
    })
})

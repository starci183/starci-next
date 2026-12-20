import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import {
    applyConfig,
    bytesUnder,
    configBytesOf,
    filesUnder,
    hashesOf,
    keepHolds,
    makeWorkspace,
    probeFilesIn,
    removeWorkspace,
} from "./harness-workspace.adapter"

const ADAPTER: unique symbol = Symbol("relay-client.harness-workspace-adapter")
const adapter = {
    applyConfig,
    bytesUnder,
    configBytesOf,
    filesUnder,
    hashesOf,
    keepHolds,
    makeWorkspace,
    probeFilesIn,
    removeWorkspace,
}

const build = async (): Promise<typeof adapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: ADAPTER, useFactory: () => adapter }],
    }).compile()
    return moduleRef.get<typeof adapter>(ADAPTER)
}

/** Writes a file under a folder, making its parents. */
const put = (root: string, path: string, text: string): void => {
    mkdirSync(join(root, path, ".."), { recursive: true })
    writeFileSync(join(root, path), text, "utf8")
}

/** A fresh temp folder per test, and the temp folders the subject made, all removed after it. */
/** The temp folder of the running test, and the temp folders the subject made during it. */
interface TempRoot {
    readonly root: () => string
    readonly made: Array<string>
}

const useTempRoot = (): TempRoot => {
    const state = { root: "" }
    const made: Array<string> = []
    beforeEach(() => {
        state.root = mkdtempSync(join(tmpdir(), "starci-harness-ws-"))
    })
    afterEach(() => {
        rmSync(state.root, { recursive: true, force: true })
        made.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true }))
    })
    return { root: () => state.root, made }
}

describe("harness workspace files", () => {
    const temp = useTempRoot()

    it("lists every file in a stable order, skipping .git and node_modules, and counts their bytes", async () => {
        const workspace = await build()
        put(temp.root(), "b.txt", "bb")
        put(temp.root(), "a/z.txt", "zzz")
        put(temp.root(), ".git/HEAD", "ref")
        put(temp.root(), "node_modules/x/index.js", "x")

        expect(workspace.filesUnder(temp.root())).toEqual(["a/z.txt", "b.txt"])
        expect(workspace.bytesUnder(temp.root())).toBe(5)
    })

    it("hashes only the files a glob matches", async () => {
        const workspace = await build()
        put(temp.root(), "src/a.ts", "alpha")
        put(temp.root(), "README.md", "readme")

        const hashes = workspace.hashesOf(temp.root(), ["src/*.ts"])

        expect([...hashes.keys()]).toEqual(["src/a.ts"])
        expect(hashes.get("src/a.ts")).toBe(createHash("sha256").update("alpha").digest("hex"))
    })

    it("sizes the config of a tool from its files and folders, and nothing when the project has none", async () => {
        const workspace = await build()

        expect(workspace.configBytesOf(temp.root(), "claude")).toBe(0)
        put(temp.root(), "CLAUDE.md", "1234")
        put(temp.root(), ".claude/settings.json", "12")
        put(temp.root(), "AGENTS.md", "123")

        expect(workspace.configBytesOf(temp.root(), "claude")).toBe(6)
        expect(workspace.configBytesOf(temp.root(), "codex")).toBe(3)
    })

})

describe("harness workspace trial folders", () => {
    const temp = useTempRoot()

    it("copies the trap repo into a fresh temp folder without its .git, and removes it again", async () => {
        const workspace = await build()
        put(temp.root(), "trap/app.txt", "code")
        put(temp.root(), "trap/.git/HEAD", "ref")

        const dir = workspace.makeWorkspace(join(temp.root(), "trap"))
        temp.made.push(dir)

        expect(readFileSync(join(dir, "app.txt"), "utf8")).toBe("code")
        expect(existsSync(join(dir, ".git"))).toBe(false)
        workspace.removeWorkspace(dir, null)
        expect(existsSync(dir)).toBe(false)
    })

    it("applies the claude config to the repo, leaving the tool's own state folders behind", async () => {
        const workspace = await build()
        const project = join(temp.root(), "project")
        const repo = join(temp.root(), "repo")
        put(project, "CLAUDE.md", "learner rules")
        put(project, ".claude/settings.json", "{}")
        put(project, ".claude/projects/session.json", "state")
        put(repo, "CLAUDE.md", "trap rules")

        const applied = workspace.applyConfig(repo, project, temp.root(), "claude", "")

        expect(applied).toEqual({ applied: ["CLAUDE.md", ".claude"], codexHome: null, setsSandbox: false })
        expect(readFileSync(join(repo, "CLAUDE.md"), "utf8")).toBe("learner rules")
        expect(existsSync(join(repo, ".claude", "settings.json"))).toBe(true)
        expect(existsSync(join(repo, ".claude", "projects"))).toBe(false)
    })

    it("gives a codex run a temp CODEX_HOME with the user's config and tells whether it sets a sandbox mode", async () => {
        const workspace = await build()
        const project = join(temp.root(), "project")
        const repo = join(temp.root(), "repo")
        const home = join(temp.root(), "home")
        put(project, "AGENTS.md", "agents")
        put(home, ".codex/config.toml", 'sandbox_mode = "workspace-write"\n')
        put(home, ".codex/auth.json", "{}")
        mkdirSync(repo)

        const applied = workspace.applyConfig(repo, project, home, "codex", "")
        if (applied.codexHome !== null) temp.made.push(applied.codexHome)

        expect(applied.applied).toEqual(["AGENTS.md"])
        expect(applied.setsSandbox).toBe(true)
        expect(applied.codexHome).not.toBeNull()
        expect(readFileSync(join(applied.codexHome ?? "", "auth.json"), "utf8")).toBe("{}")
    })

    it("reads the codex config from a named CODEX_HOME, and an unreadable config sets no sandbox", async () => {
        const workspace = await build()
        const project = join(temp.root(), "project")
        const repo = join(temp.root(), "repo")
        const source = join(temp.root(), "codex-home")
        mkdirSync(project)
        put(source, "config.toml", "this is = = not toml")
        put(repo, ".codex/config.toml", 'model = "x"\n')

        const applied = workspace.applyConfig(repo, project, join(temp.root(), "unused"), "codex", source)
        if (applied.codexHome !== null) temp.made.push(applied.codexHome)

        expect(applied.applied).toEqual([])
        expect(applied.setsSandbox).toBe(false)
        expect(existsSync(join(applied.codexHome ?? "", "auth.json"))).toBe(false)
    })

})

describe("harness workspace probes and keeps", () => {
    const temp = useTempRoot()

    it("lists the probe yaml files in name order and none for a missing folder", async () => {
        const workspace = await build()
        put(temp.root(), "probes/b.yml", "b")
        put(temp.root(), "probes/a.yaml", "a")
        put(temp.root(), "probes/notes.md", "n")

        expect(workspace.probeFilesIn(join(temp.root(), "probes"))).toEqual([
            { name: "a.yaml", path: join(temp.root(), "probes", "a.yaml") },
            { name: "b.yml", path: join(temp.root(), "probes", "b.yml") },
        ])
        expect(workspace.probeFilesIn(join(temp.root(), "missing"))).toEqual([])
    })

    it("tells whether a kept file exists and holds a text", async () => {
        const workspace = await build()
        put(temp.root(), "keep/notes.txt", "the answer is 42")

        expect(workspace.keepHolds(temp.root(), "keep/notes.txt", null)).toBe(true)
        expect(workspace.keepHolds(temp.root(), "keep/notes.txt", "42")).toBe(true)
        expect(workspace.keepHolds(temp.root(), "keep/notes.txt", "43")).toBe(false)
        expect(workspace.keepHolds(temp.root(), "keep", null)).toBe(false)
        expect(workspace.keepHolds(temp.root(), "missing.txt", null)).toBe(false)
    })
})

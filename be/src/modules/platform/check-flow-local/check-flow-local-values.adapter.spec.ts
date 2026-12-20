import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import type { LocalFlowEnv } from "./check-flow-local.contracts"
import type { ProcessPort, ProcessResult } from "./check-flow-local.port"
import {
    commandCheck,
    envCheck,
    fileCheck,
    isSpec,
    jsonCheck,
    parseJsonSafe,
    readFileSafe,
    tomlCheck,
} from "./check-flow-local-values.adapter"

const VALUES_ADAPTER: unique symbol = Symbol("check-flow-local.values")

/** The adapter under test, resolved through a testing module as the unit spec standard asks. */
interface ValuesAdapter {
    readonly commandCheck: typeof commandCheck
    readonly envCheck: typeof envCheck
    readonly fileCheck: typeof fileCheck
    readonly isSpec: typeof isSpec
    readonly jsonCheck: typeof jsonCheck
    readonly parseJsonSafe: typeof parseJsonSafe
    readonly readFileSafe: typeof readFileSafe
    readonly tomlCheck: typeof tomlCheck
}

const adapter = async (): Promise<ValuesAdapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            {
                provide: VALUES_ADAPTER,
                useFactory: (): ValuesAdapter => ({
                    commandCheck,
                    envCheck,
                    fileCheck,
                    isSpec,
                    jsonCheck,
                    parseJsonSafe,
                    readFileSafe,
                    tomlCheck,
                }),
            },
        ],
    }).compile()
    return moduleRef.get<ValuesAdapter>(VALUES_ADAPTER)
}

const ran = (exitCode: number, stdout: string): ProcessResult => ({
    exitCode,
    stdout,
    stderr: "",
    timedOut: false,
    ms: 1,
})

/** The temp folders the tests made, removed after each test. */
const made: Array<string> = []

afterEach(() => {
    made.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true }))
})

/** One test's project: a temp folder that is also home, its machine view, and a writer of project files. */
interface Fixture {
    readonly project: string
    readonly env: LocalFlowEnv
    readonly write: (path: string, text: string) => void
}

const fixture = (): Fixture => {
    const project = mkdtempSync(join(tmpdir(), "starci-values-"))
    made.push(project)
    const write = (path: string, text: string): void => {
        const file = join(project, path)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, text)
    }
    return { project, env: { project, home: project, env: {} }, write }
}

describe("safe readers", () => {
    it("parse JSON and read files without throwing", async () => {
        const { project, write } = fixture()
        const values = await adapter()
        write("a.txt", "hello")

        expect(values.parseJsonSafe('{"a":1}')).toEqual({ ok: true, value: { a: 1 } })
        expect(values.parseJsonSafe("{nope").ok).toBe(false)
        expect(values.readFileSafe(join(project, "a.txt"))).toEqual({ ok: true, value: "hello" })
        expect(values.readFileSafe(join(project, "gone.txt")).ok).toBe(false)
        expect([values.isSpec({ path: "x" }), values.isSpec("x"), values.isSpec(null)]).toEqual([true, false, false])
    })
})

describe("file", () => {
    it("fails when no file of the path exists", async () => {
        const { env } = fixture()
        const values = await adapter()

        expect(values.fileCheck({ path: "CLAUDE.md" }, env)).toEqual({ passed: false, why: "file not found" })
    })

    it("passes on the first file that holds the text, matches the regex and has the size", async () => {
        const { env, write } = fixture()
        const values = await adapter()
        write("AGENTS.md", "short")
        write("CLAUDE.md", "# Rules\nRun the Tests before every commit.\n")

        const answer = values.fileCheck(
            { path: ["AGENTS.md", "CLAUDE.md"], minBytes: 10, contains: "commit", matches: "run the tests" },
            env,
        )

        expect(answer).toEqual({ passed: true, why: "found" })
    })

    it("fails a found file whose content misses the size, the text or the regex", async () => {
        const { env, write } = fixture()
        const values = await adapter()
        write("CLAUDE.md", "tiny")
        const missed = { passed: false, why: "file found but its content is too small or misses the required text" }

        expect(values.fileCheck({ path: "CLAUDE.md", minBytes: 100 }, env)).toEqual(missed)
        expect(values.fileCheck({ path: "CLAUDE.md", contains: "rules" }, env)).toEqual(missed)
        expect(values.fileCheck({ path: "CLAUDE.md", matches: "^rules" }, env)).toEqual(missed)
    })
})

describe("json", () => {
    it("joins a list over every file that has it and checks every pattern matches some entry", async () => {
        const { env, write } = fixture()
        const values = await adapter()
        write(".claude/settings.json", JSON.stringify({ permissions: { deny: ["Bash(rm -rf:*)"] } }))
        write(".claude/settings.local.json", JSON.stringify({ permissions: { deny: ["Read(.env)"] } }))
        const spec = {
            path: [".claude/settings.json", ".claude/settings.local.json"],
            at: "permissions.deny",
            nonEmpty: true,
            matchesAll: ["rm -rf", "\\.env", 3],
        }

        expect(values.jsonCheck(spec, env)).toEqual({ passed: true, why: "permissions.deny ok" })
        expect(values.jsonCheck({ ...spec, matchesAll: ["git push"] }, env)).toEqual({
            passed: false,
            why: "no permissions.deny entry matches git push",
        })
    })

    it("lets the first file that defines a scalar win and skips files that are not JSON", async () => {
        const { env, write } = fixture()
        const values = await adapter()
        write("broken.json", "{not json")
        write("first.json", JSON.stringify({ model: "opus" }))
        write("second.json", JSON.stringify({ model: "haiku" }))
        const spec = { path: ["broken.json", "first.json", "second.json"], at: "model" }

        expect(values.jsonCheck({ ...spec, equals: "opus" }, env).passed).toBe(true)
        expect(values.jsonCheck({ ...spec, equals: "haiku" }, env)).toEqual({
            passed: false,
            why: "model is not the expected value",
        })
        expect(values.jsonCheck({ ...spec, oneOf: ["sonnet", "haiku"] }, env)).toEqual({
            passed: false,
            why: "model is not one of sonnet, haiku",
        })
        expect(values.jsonCheck({ ...spec, oneOf: ["opus"] }, env).passed).toBe(true)
    })

    it("fails a key that is not set or is empty when it must be filled", async () => {
        const { env, write } = fixture()
        const values = await adapter()
        write("mcp.json", JSON.stringify({ mcpServers: {} }))

        expect(values.jsonCheck({ path: "mcp.json", at: "servers" }, env)).toEqual({
            passed: false,
            why: "servers is not set",
        })
        expect(values.jsonCheck({ path: "mcp.json", at: "mcpServers", nonEmpty: true }, env)).toEqual({
            passed: false,
            why: "mcpServers is empty",
        })
    })
})

describe("toml", () => {
    it("reads sections, quoted keys, scalars, lists and drops comments outside strings", async () => {
        const { env, write } = fixture()
        const values = await adapter()
        write(
            ".codex/config.toml",
            [
                "# codex config",
                'sandbox_mode = "workspace-write" # trailing comment',
                "approval = 'on-request'",
                "",
                "[mcp_servers.docs]",
                'command = "npx # not a comment"',
                "retries = 3",
                "enabled = true",
                "verbose = false",
                'args = ["-y", "docs-server"]',
                "empty = []",
                "bare = word",
                '["quoted.section"]',
                '"key" = 1.5',
            ].join("\n"),
        )
        const at = (key: string, extra: Record<string, unknown>) =>
            values.tomlCheck({ path: ".codex/config.toml", at: key, ...extra }, env).passed

        expect(at("sandbox_mode", { equals: "workspace-write" })).toBe(true)
        expect(at("approval", { equals: "on-request" })).toBe(true)
        expect(at("mcp_servers.docs.command", { equals: "npx # not a comment" })).toBe(true)
        expect(at("mcp_servers.docs.retries", { equals: 3 })).toBe(true)
        expect(at("mcp_servers.docs.enabled", { equals: true })).toBe(true)
        expect(at("mcp_servers.docs.verbose", { equals: false })).toBe(true)
        expect(at("mcp_servers.docs.args", { equals: ["-y", "docs-server"] })).toBe(true)
        expect(at("mcp_servers.docs.empty", { nonEmpty: true })).toBe(false)
        expect(at("mcp_servers.docs.bare", { equals: "word" })).toBe(true)
        expect(at("quoted.section.key", { equals: 1.5 })).toBe(true)
    })

    it("adds to a section opened twice", async () => {
        const { env, write } = fixture()
        const values = await adapter()
        write("c.toml", ["[a]", "x = 1", "[b]", "y = 2", "[a]", "z = 3"].join("\n"))

        expect(values.tomlCheck({ path: "c.toml", at: "a", equals: { x: 1, z: 3 } }, env).passed).toBe(true)
    })
})

describe("env", () => {
    it("checks a variable is set to something, or is not set", async () => {
        const { env } = fixture()
        const values = await adapter()
        const local: LocalFlowEnv = { ...env, env: { STARCI_TOKEN: "sk", EMPTY: "" } }

        expect(values.envCheck({ name: "STARCI_TOKEN", set: true }, local)).toEqual({
            passed: true,
            why: "STARCI_TOKEN must be set",
        })
        expect(values.envCheck({ name: "EMPTY", set: true }, local).passed).toBe(false)
        expect(values.envCheck({ name: "STARCI_TOKEN", set: false }, local)).toEqual({
            passed: false,
            why: "STARCI_TOKEN must not be set",
        })
        expect(values.envCheck({ name: "MISSING", set: false }, local).passed).toBe(true)
    })
})

describe("command", () => {
    it("runs the command in the project through the shell and checks the exit code and the output", async () => {
        const { project, env } = fixture()
        const values = await adapter()
        const proc = mock<ProcessPort>()
        proc.run.mockResolvedValue(ran(0, "v22.1.0\n"))

        const answer = await values.commandCheck({ run: "node --version", stdoutMatches: "^v22" }, env, proc)

        expect(answer).toEqual({ passed: true, why: "command ok" })
        expect(proc.run.mock.calls).toEqual([
            [{ command: "node --version", args: [], cwd: project, timeoutMs: 30_000, shell: true }],
        ])
    })

    it("fails a real run on an exit code other than the wanted one, or an output that does not match", async () => {
        const { env } = fixture()
        const values = await adapter()
        const proc = mock<ProcessPort>()
        proc.run.mockResolvedValue(ran(1, "boom"))

        expect(await values.commandCheck({ run: "npm test" }, env, proc)).toEqual({
            passed: false,
            why: "unexpected exit code",
        })
        expect(await values.commandCheck({ run: "npm test", exitCode: 1 }, env, proc)).toEqual({
            passed: true,
            why: "command ok",
        })
        expect(await values.commandCheck({ run: "npm test", exitCode: 1, stdoutMatches: "ok" }, env, proc)).toEqual({
            passed: false,
            why: "stdout does not match",
        })
    })

    it("reads a fixture's stub instead of running, checking the exit code only when the spec names one", async () => {
        const { env } = fixture()
        const values = await adapter()
        const proc = mock<ProcessPort>()
        const stubbed: LocalFlowEnv = { ...env, commands: { "git --version": { exitCode: 2 }, "echo hi": {} } }

        expect(await values.commandCheck({ run: "git --version" }, stubbed, proc)).toEqual({
            passed: true,
            why: "command ok",
        })
        expect(await values.commandCheck({ run: "git --version", exitCode: 0 }, stubbed, proc)).toEqual({
            passed: false,
            why: "unexpected exit code",
        })
        expect(await values.commandCheck({ run: "echo hi", stdoutMatches: "." }, stubbed, proc)).toEqual({
            passed: false,
            why: "stdout does not match",
        })
        expect(await values.commandCheck({ run: "npm test" }, stubbed, proc)).toEqual({
            passed: false,
            why: "command has no stub in this fixture",
        })
        expect(proc.run).not.toHaveBeenCalled()
    })
})

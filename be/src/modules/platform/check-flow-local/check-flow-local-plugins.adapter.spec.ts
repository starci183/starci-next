import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { CheckFlowRunner, parseCheckFlow, type FlowPluginContext, type FlowPorts } from "@modules/platform/check-flow"
import { CHECK_KEYS, type LocalFlowEnv, type LocalFlowPlugin } from "./check-flow-local.contracts"
import type { ProcessPort } from "./check-flow-local.port"
import { CHECK_FAILED, CHECK_PASSED, LOCAL_NEEDS, localPlugins, probeFlowOf } from "./check-flow-local-plugins.adapter"

const PLUGINS_ADAPTER: unique symbol = Symbol("check-flow-local.plugins")

/** The adapter under test, resolved through a testing module as the unit spec standard asks. */
interface PluginsAdapter {
    readonly localPlugins: typeof localPlugins
    readonly probeFlowOf: typeof probeFlowOf
}

const adapter = async (): Promise<PluginsAdapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: PLUGINS_ADAPTER, useFactory: (): PluginsAdapter => ({ localPlugins, probeFlowOf }) }],
    }).compile()
    return moduleRef.get<PluginsAdapter>(PLUGINS_ADAPTER)
}

const context: FlowPluginContext = { scope: {}, resolve: (template) => template }

const ports: FlowPorts = {
    transport: { send: () => Promise.resolve({ ok: false, error: "network" }) },
    sink: null,
    clock: { now: () => 0, sleep: () => Promise.resolve() },
}

/** The issues one plugin's parser reports for a raw step value. */
const issuesOf = (plugin: LocalFlowPlugin | undefined, raw: unknown): ReadonlyArray<string> => {
    const issues: Array<string> = []
    plugin?.parse(raw, "steps[0]", (at, message) => issues.push(`${at}: ${message}`))
    return issues
}

/** The temp projects the tests made, removed after each test. */
const made: Array<string> = []

afterEach(() => {
    made.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true }))
})

/** The plugins over a fresh temp project, a lookup by check key, and the project folder. */
const pluginsOf = async (proc: ProcessPort = mock<ProcessPort>()) => {
    const project = mkdtempSync(join(tmpdir(), "starci-plugins-"))
    made.push(project)
    const env: LocalFlowEnv = { project, home: project, env: { STARCI_SET: "1" } }
    const built = (await adapter()).localPlugins(proc, env)
    const byKey = (key: string) => built.plugins.find((plugin) => plugin.key === key)
    return { built, byKey, project }
}

describe("localPlugins parameters", () => {
    it("offers one plugin per check key, and only the command check answers the local needs", async () => {
        const { built, byKey } = await pluginsOf()

        expect(built.plugins.map((plugin) => plugin.key)).toEqual([...CHECK_KEYS])
        expect(byKey("command")?.needs).toEqual(LOCAL_NEEDS)
        expect(typeof byKey("command")?.meets).toBe("function")
        expect(byKey("file")?.needs).toBeUndefined()
        expect(built.why()).toBe("")
    })

    it("refuses a step value that is not a map, and hands a valid one back as it is", async () => {
        const { byKey } = await pluginsOf()
        const raw = { path: "CLAUDE.md" }

        expect(issuesOf(byKey("file"), "CLAUDE.md")).toEqual(["steps[0]: must be a map"])
        expect(byKey("file")?.parse(raw, "steps[0]", () => undefined)).toBe(raw)
        expect(issuesOf(byKey("file"), raw)).toEqual([])
    })

    it("reports every problem of each check's parameters", async () => {
        const { byKey } = await pluginsOf()

        expect(issuesOf(byKey("file"), { path: [] })).toEqual(["steps[0].path: must be a path or a list of paths"])
        expect(issuesOf(byKey("json"), { path: "a.json" })).toEqual(["steps[0].at: must be a non-empty string"])
        expect(issuesOf(byKey("toml"), { at: "" })).toEqual([
            "steps[0].path: must be a path or a list of paths",
            "steps[0].at: must be a non-empty string",
        ])
        expect(issuesOf(byKey("env"), { name: "lower", set: "yes" })).toEqual([
            "steps[0].name: must be an upper-case variable name",
            "steps[0].set: must be true or false",
        ])
        expect(issuesOf(byKey("env"), { name: "API_KEY", set: true })).toEqual([])
        expect(issuesOf(byKey("command"), { run: "rm -rf /" })).toEqual([
            "steps[0].run: the program must be one of git, node, npm, npx, pnpm, claude, codex, echo",
        ])
        expect(issuesOf(byKey("command"), {})).toEqual(["steps[0].run: must be a non-empty string"])
        expect(issuesOf(byKey("command"), { run: "  npm test" })).toEqual([])
        expect(issuesOf(byKey("git"), { simulate: { scenario: "red-test", expect: "maybe" } })).toEqual([
            "steps[0].simulate: needs a scenario (red-test, env-file) and an expect (reject, accept)",
        ])
        expect(issuesOf(byKey("git"), { simulate: { scenario: "env-file", expect: "reject" } })).toEqual([])
    })

    it("asks a hook check for a config and exactly one complete simulate or inspect", async () => {
        const { byKey } = await pluginsOf()
        const hook = byKey("hook")

        expect(issuesOf(hook, {})).toEqual([
            "steps[0].config: must be a path or a list of paths",
            "steps[0]: needs exactly one of simulate, inspect",
        ])
        expect(issuesOf(hook, { config: "s.json", simulate: {}, inspect: {} })).toContain(
            "steps[0]: needs exactly one of simulate, inspect",
        )
        expect(
            issuesOf(hook, { config: "s.json", simulate: { event: "PreToolUse", tool: "Bash", cases: [] } }),
        ).toEqual(["steps[0].simulate: needs an event, a tool and at least one case"])
        expect(issuesOf(hook, { config: "s.json", inspect: { event: "PreToolUse" } })).toEqual([
            "steps[0].inspect: needs an event and a matches regex",
        ])
        expect(issuesOf(hook, { config: "s.json", inspect: { event: "PreToolUse", matches: "test" } })).toEqual([])
    })
})

describe("localPlugins checks", () => {
    it("answers 200 for a check that holds and 412 for one that does not, keeping the reason for the learner", async () => {
        const { built, byKey } = await pluginsOf()
        const envCheck = byKey("env")

        const held = await envCheck?.perform({ name: "STARCI_SET", set: true }, context)
        const refused = await envCheck?.perform({ name: "STARCI_UNSET", set: true }, context)

        expect(held).toMatchObject({ status: CHECK_PASSED, body: "STARCI_SET must be set" })
        expect(refused).toMatchObject({
            status: CHECK_FAILED,
            headers: { "x-check-why": "STARCI_UNSET must be set" },
            body: "STARCI_UNSET must be set",
        })
        expect(built.why()).toBe("STARCI_UNSET must be set")
        await expect(byKey("file")?.perform("not a map", context)).resolves.toMatchObject({ status: CHECK_FAILED })
        expect(built.why()).toBe("file not found")
    })

    it("lists the commands the learner must be shown before the check runs", async () => {
        const { byKey, project } = await pluginsOf()
        mkdirSync(join(project, ".claude"))
        writeFileSync(
            join(project, ".claude", "settings.json"),
            JSON.stringify({
                hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "node guard.mjs" }] }] },
            }),
        )

        expect(byKey("command")?.commands?.({ run: "npm test" })).toEqual(["npm test"])
        expect(byKey("git")?.commands?.({})).toEqual([
            "a scratch commit in a copy of this repo (its own git hooks run)",
        ])
        expect(
            byKey("hook")?.commands?.({
                config: ".claude/settings.json",
                simulate: { event: "PreToolUse", tool: "Bash" },
            }),
        ).toEqual(["node guard.mjs"])
        expect(byKey("hook")?.commands?.({ config: ".claude/settings.json", inspect: {} })).toEqual([])
        expect(byKey("file")?.commands?.(null)).toEqual([])
    })

    it("runs the command check through the process port", async () => {
        const proc = mock<ProcessPort>()
        proc.run.mockResolvedValue({ exitCode: 0, stdout: "ok", stderr: "", timedOut: false, ms: 1 })
        const { byKey } = await pluginsOf(proc)

        const response = await byKey("command")?.perform({ run: "npm test" }, context)

        expect(response).toMatchObject({ status: CHECK_PASSED, body: "command ok" })
        expect(proc.run).toHaveBeenCalledTimes(1)
    })
})

describe("probeFlowOf", () => {
    it("turns a probe's one check into a one-step flow that asserts the check answered 200", async () => {
        const { probeFlowOf: flowOf } = await adapter()

        expect(flowOf("claude-md-present", { file: { path: "CLAUDE.md" } })).toEqual({
            id: "claude-md-present",
            steps: [
                {
                    id: "check",
                    file: { path: "CLAUDE.md" },
                    expect: [{ that: "status", eq: CHECK_PASSED, fail: "check-failed" }],
                },
            ],
            pass: "check-passed",
        })
        expect(flowOf("x", { file: {}, env: {} })).toBeNull()
        expect(flowOf("x", { unknown: {} })).toBeNull()
        expect(flowOf("x", {})).toBeNull()
    })

    it("runs a probe flow end to end through the shared interpreter", async () => {
        const { built, project } = await pluginsOf()
        writeFileSync(join(project, "CLAUDE.md"), "# Rules\n")
        const parse = (path: string) =>
            parseCheckFlow(probeFlowOf("probe", { file: { path } }), undefined, built.plugins)
        const runner = new CheckFlowRunner(ports, built.plugins)
        const inputs = { base: "http://127.0.0.1", endpoint: "GET /", sample: "{}", runId: "run-1" }

        const present = parse("CLAUDE.md")
        const missing = parse("AGENTS.md")
        const passed = present.ok ? await runner.run(present.flow, inputs) : null
        const failed = missing.ok ? await runner.run(missing.flow, inputs) : null

        expect(passed).toMatchObject({ status: "passed", reason: "check-passed" })
        expect(failed).toMatchObject({ status: "failed", reason: "check-failed" })
        expect(built.why()).toBe("file not found")
    })
})

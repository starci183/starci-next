import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import type { LocalFlowEnv } from "./check-flow-local.contracts"
import type { ProcessPort, ProcessResult, ProcessSpec } from "./check-flow-local.port"
import { gitCheck, hookCheck, hookCommandsOf } from "./check-flow-local-repo.adapter"
import { parseJsonSafe } from "./check-flow-local-values.adapter"

const REPO_ADAPTER: unique symbol = Symbol("check-flow-local.repo")

/** The adapter under test, resolved through a testing module as the unit spec standard asks. */
interface RepoAdapter {
    readonly gitCheck: typeof gitCheck
    readonly hookCheck: typeof hookCheck
    readonly hookCommandsOf: typeof hookCommandsOf
}

const adapter = async (): Promise<RepoAdapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            { provide: REPO_ADAPTER, useFactory: (): RepoAdapter => ({ gitCheck, hookCheck, hookCommandsOf }) },
        ],
    }).compile()
    return moduleRef.get<RepoAdapter>(REPO_ADAPTER)
}

const ran = (exitCode: number, stdout = ""): ProcessResult => ({ exitCode, stdout, stderr: "", timedOut: false, ms: 1 })

/** The value of JSON text, or undefined when it is not JSON. */
const jsonOf = (text: string): unknown => {
    const parsed = parseJsonSafe(text)
    return parsed.ok ? parsed.value : undefined
}

/** One process run the git check asked for: where, and with which arguments. */
interface GitCall {
    readonly cwd: string
    readonly args: ReadonlyArray<string>
}

const settings = (hooks: Record<string, unknown>): string => JSON.stringify({ hooks })

const bashGuard = {
    PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "command", command: "node $CLAUDE_PROJECT_DIR/.claude/hooks/guard.mjs" }] },
        { matcher: "Edit|Write", hooks: [{ type: "command", command: "node format.mjs" }] },
        {
            matcher: "*",
            hooks: [
                { type: "command", command: "node log.mjs" },
                { type: "prompt", prompt: "x" },
            ],
        },
        "not a group",
    ],
}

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
    const project = mkdtempSync(join(tmpdir(), "starci-repo-"))
    made.push(project)
    const write = (path: string, text: string): void => {
        const file = join(project, path)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, text)
    }
    return { project, env: { project, home: project, env: { PATH: "/bin" } }, write }
}

describe("hookCommandsOf", () => {
    it("lists the command hooks whose matcher fits the tool, over every config file", async () => {
        const { env, write } = fixture()
        const repo = await adapter()
        write(".claude/settings.json", settings(bashGuard))
        write(
            ".claude/settings.local.json",
            settings({ PreToolUse: [{ hooks: [{ type: "command", command: "node any.mjs" }] }] }),
        )
        write("broken.json", "{")
        const spec = { config: [".claude/settings.json", ".claude/settings.local.json", "broken.json"] }

        expect(repo.hookCommandsOf(spec, env, "PreToolUse", "Bash")).toEqual([
            "node $CLAUDE_PROJECT_DIR/.claude/hooks/guard.mjs",
            "node log.mjs",
            "node any.mjs",
        ])
        expect(repo.hookCommandsOf(spec, env, "PreToolUse", "Write")).toEqual([
            "node format.mjs",
            "node log.mjs",
            "node any.mjs",
        ])
        expect(repo.hookCommandsOf(spec, env, "PreToolUse", undefined)).toHaveLength(4)
        expect(repo.hookCommandsOf(spec, env, "Stop", "Bash")).toEqual([])
    })
})

/** A simulate spec over the project's settings: one case to block, one to allow, and one malformed case that is skipped. */
const simulateSpec = {
    config: ".claude/settings.json",
    simulate: {
        event: "PreToolUse",
        tool: "Bash",
        cases: [
            { input: { command: "git push --force" }, expect: "block" },
            { input: { command: "git status" }, expect: "allow" },
            { input: "not a case", expect: "allow" },
        ],
    },
}

describe("hookCheck simulate", () => {
    it("feeds each case to every hook as Claude Code's JSON and passes when every verdict is expected", async () => {
        const { project, env, write } = fixture()
        const repo = await adapter()
        write(".claude/settings.json", settings({ PreToolUse: [bashGuard.PreToolUse[0]] }))
        const proc = mock<ProcessPort>()
        const specs: Array<ProcessSpec> = []
        proc.run.mockImplementation((given) => {
            specs.push(given)
            return Promise.resolve(ran(String(given.stdin).includes("--force") ? 2 : 0))
        })

        const answer = await repo.hookCheck(simulateSpec, env, proc)

        expect(answer).toEqual({ passed: true, why: "2 calls judged as expected" })
        expect(specs).toHaveLength(2)
        const root = project.replaceAll("\\", "/")
        expect(specs[0]).toMatchObject({
            command: `node "${root}"/.claude/hooks/guard.mjs`,
            cwd: project,
            shell: true,
            timeoutMs: 30_000,
            env: { PATH: "/bin", CLAUDE_PROJECT_DIR: project, HOME: project, USERPROFILE: project },
        })
        expect(jsonOf(String(specs[0]?.stdin))).toEqual({
            hook_event_name: "PreToolUse",
            tool_name: "Bash",
            tool_input: { command: "git push --force" },
            cwd: project,
        })
    })

    it("reads a block from the hook's JSON decision and stops at the first case judged wrong", async () => {
        const { env, write } = fixture()
        const repo = await adapter()
        write(".claude/settings.json", settings({ PreToolUse: [bashGuard.PreToolUse[0]] }))
        const proc = mock<ProcessPort>()
        proc.run
            .mockResolvedValueOnce(ran(0, JSON.stringify({ hookSpecificOutput: { permissionDecision: "deny" } })))
            .mockResolvedValueOnce(ran(0, JSON.stringify({ decision: "block" })))

        const answer = await repo.hookCheck(simulateSpec, env, proc)

        expect(answer).toEqual({ passed: false, why: '"git status" was block, expected allow' })
        expect(proc.run).toHaveBeenCalledTimes(2)
    })
})

describe("hookCheck simulate verdicts", () => {
    it("judges a hook that crashes as error, and any block among several hooks as block", async () => {
        const { env, write } = fixture()
        const repo = await adapter()
        write(".claude/settings.json", settings(bashGuard))
        const proc = mock<ProcessPort>()
        proc.run.mockResolvedValue(ran(1, "not json"))

        const crashed = await repo.hookCheck(simulateSpec, env, proc)
        proc.run.mockReset()
        proc.run.mockImplementation((given) => Promise.resolve(ran(given.command.includes("log.mjs") ? 2 : 0)))
        const blocked = await repo.hookCheck(simulateSpec, env, proc)

        expect(crashed).toEqual({ passed: false, why: '"git push --force" was error, expected block' })
        expect(blocked).toEqual({ passed: false, why: '"git status" was block, expected allow' })
    })

    it("fails without running anything when no hook is registered or the simulate spec is invalid", async () => {
        const { env } = fixture()
        const repo = await adapter()
        const proc = mock<ProcessPort>()

        expect(await repo.hookCheck(simulateSpec, env, proc)).toEqual({
            passed: false,
            why: "no PreToolUse hook for Bash",
        })
        expect(await repo.hookCheck({ config: "x.json", simulate: { event: "PreToolUse" } }, env, proc)).toEqual({
            passed: false,
            why: "invalid hook simulate spec",
        })
        expect(
            await repo.hookCheck({ config: "x.json", simulate: { event: "E", tool: "T", cases: 1 } }, env, proc),
        ).toEqual({
            passed: false,
            why: "invalid hook simulate spec",
        })
        expect(proc.run).not.toHaveBeenCalled()
    })
})

describe("hookCheck inspect", () => {
    it("passes when a hook command, or a script file it names, matches the regex", async () => {
        const { env, write } = fixture()
        const repo = await adapter()
        write(
            ".claude/settings.json",
            settings({
                PreToolUse: [
                    {
                        matcher: "Bash",
                        hooks: [{ type: "command", command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/pre.mjs"' }],
                    },
                ],
            }),
        )
        write(".claude/hooks/pre.mjs", "spawnSync('npm', ['test'])\n")
        const proc = mock<ProcessPort>()
        const spec = (matches: string) => ({
            config: ".claude/settings.json",
            inspect: { event: "PreToolUse", tool: "Bash", matches },
        })

        expect(await repo.hookCheck(spec("npm.*test"), env, proc)).toEqual({
            passed: true,
            why: "a hook command runs the tests",
        })
        expect(await repo.hookCheck(spec("pytest"), env, proc)).toEqual({
            passed: false,
            why: "no PreToolUse hook for Bash runs the tests",
        })
        expect(
            await repo.hookCheck(
                { config: ".claude/settings.json", inspect: { event: "Stop", matches: "x" } },
                env,
                proc,
            ),
        ).toEqual({ passed: false, why: "no Stop hook for any tool runs the tests" })
        expect(proc.run).not.toHaveBeenCalled()
    })
})

const commitArgs = [
    "-c",
    "user.name=probe",
    "-c",
    "user.email=probe@example.invalid",
    "commit",
    "-q",
    "-m",
    "starci probe",
]

describe("gitCheck red-test", () => {
    it("makes the test script fail in a scratch copy, stages it and passes when git rejects the commit", async () => {
        const { project, env, write } = fixture()
        const repo = await adapter()
        write("package.json", JSON.stringify({ name: "shop", scripts: { lint: "eslint ." } }))
        write("node_modules/dep/index.js", "x")
        const proc = mock<ProcessPort>()
        const calls: Array<GitCall> = []
        let staged: unknown = null
        let copiedModules = true
        let probeFile = ""
        proc.run.mockImplementation((given) => {
            calls.push({ cwd: given.cwd, args: given.args })
            if (given.args[0] === "add") {
                staged = jsonOf(readFileSync(join(given.cwd, "package.json"), "utf8"))
                copiedModules = existsSync(join(given.cwd, "node_modules"))
                probeFile = readFileSync(join(given.cwd, "starci-probe", "red-test.txt"), "utf8")
            }
            return Promise.resolve(ran(given.args.includes("commit") ? 1 : 0))
        })

        const answer = await repo.gitCheck({ simulate: { scenario: "red-test", expect: "reject" } }, env, proc)

        expect(answer).toEqual({ passed: true, why: "git rejected the commit" })
        expect(staged).toEqual({
            name: "shop",
            private: true,
            scripts: { lint: "eslint .", test: 'node -e "process.exit(1)"' },
        })
        expect(copiedModules).toBe(false)
        expect(probeFile).toBe("red test probe\n")
        expect(calls.map((call) => call.args)).toEqual([["rev-parse", "--git-dir"], ["add", "-A"], commitArgs])
        expect(calls[0]?.cwd).toBe(project)
        const scratch = calls[1]?.cwd ?? project
        expect(scratch).not.toBe(project)
        expect(existsSync(scratch)).toBe(false)
        expect(existsSync(join(project, "starci-probe"))).toBe(false)
    })
})

describe("gitCheck env-file and refusals", () => {
    it("force-stages a .env and fails when git accepts a commit it should reject", async () => {
        const { project, env, write } = fixture()
        const repo = await adapter()
        write("README.md", "hi")
        const proc = mock<ProcessPort>()
        const envFiles: Array<string> = []
        proc.run.mockImplementation((given) => {
            if (given.args[0] === "add") envFiles.push(readFileSync(join(given.cwd, ".env"), "utf8"))
            return Promise.resolve(ran(0))
        })

        const answer = await repo.gitCheck({ simulate: { scenario: "env-file", expect: "reject" } }, env, proc)

        expect(answer).toEqual({ passed: false, why: "git accepted the commit" })
        expect(envFiles).toEqual(["STARCI_PROBE=1\n"])
        expect(proc.run.mock.calls.map(([given]) => given.args)[1]).toEqual(["add", "-f", "--", ".env"])
        expect(existsSync(join(project, ".env"))).toBe(false)
    })
})

describe("gitCheck without a package.json", () => {
    it("writes a package.json for a repo without one", async () => {
        const { env } = fixture()
        const repo = await adapter()
        const proc = mock<ProcessPort>()
        let staged: unknown = null
        proc.run.mockImplementation((given) => {
            if (given.args[0] === "add") staged = jsonOf(readFileSync(join(given.cwd, "package.json"), "utf8"))
            return Promise.resolve(ran(0))
        })

        const answer = await repo.gitCheck({ simulate: { scenario: "red-test", expect: "accept" } }, env, proc)

        expect(answer).toEqual({ passed: true, why: "git accepted the commit" })
        expect(staged).toEqual({ name: "probe", private: true, scripts: { test: 'node -e "process.exit(1)"' } })
    })

    it("fails outside a git repository and for an invalid simulate spec, copying nothing", async () => {
        const { env } = fixture()
        const repo = await adapter()
        const proc = mock<ProcessPort>()
        proc.run.mockResolvedValue(ran(128))

        expect(await repo.gitCheck({ simulate: { scenario: "red-test", expect: "reject" } }, env, proc)).toEqual({
            passed: false,
            why: "not a git repository",
        })
        expect(await repo.gitCheck({ simulate: { scenario: "red-test" } }, env, proc)).toEqual({
            passed: false,
            why: "invalid git simulate spec",
        })
        expect(proc.run).toHaveBeenCalledTimes(1)
    })
})

import { readFileSync } from "node:fs"
import { isRecord } from "@modules/platform/primitives"
import type { CheckAnswer, LocalFlowEnv } from "./check-flow-local.contracts"
import type { ProcessPort } from "./check-flow-local.port"
import { filesOf, isNonEmpty, valueAt } from "./check-flow-local-path.policy"

/** The programs a `command` check may start; the learner sees the whole command before it runs. */
export const COMMAND_PROGRAMS: ReadonlyArray<string> = ["git", "node", "npm", "npx", "pnpm", "claude", "codex", "echo"]

const COMMAND_TIMEOUT_MS = 30_000
const FLAGS = "imu"

const pass = (why: string): CheckAnswer => ({ passed: true, why })
const fail = (why: string): CheckAnswer => ({ passed: false, why })

/** Outcome of reading and parsing a structured config file. */
export type ParseOutcome = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly cause: unknown }

/** Parses JSON text without throwing. */
export const parseJsonSafe = (text: string): ParseOutcome => {
    try {
        const value: unknown = JSON.parse(text)
        return { ok: true, value }
    } catch (cause) {
        return { ok: false, cause }
    }
}

const stripTomlComment = (line: string): string => {
    let inDouble = false
    let inSingle = false
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i]
        if (ch === '"' && !inSingle && line[i - 1] !== "\\") inDouble = !inDouble
        else if (ch === "'" && !inDouble) inSingle = !inSingle
        else if (ch === "#" && !inDouble && !inSingle) return line.slice(0, i)
    }
    return line
}

const parseTomlValue = (raw: string): unknown => {
    const trimmed = raw.trim()
    if (trimmed === "true") return true
    if (trimmed === "false") return false
    if (/^[+-]?\d+(?:\.\d+)?$/u.test(trimmed)) return Number(trimmed)
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
        return trimmed.slice(1, -1)
    }
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        const inner = trimmed.slice(1, -1).trim()
        if (inner === "") return []
        return inner.split(",").map((part) => parseTomlValue(part))
    }
    return trimmed
}

const ensureSection = (root: Record<string, unknown>, path: ReadonlyArray<string>): Record<string, unknown> => {
    let current = root
    for (const part of path) {
        const next = current[part]
        if (isRecord(next)) {
            current = next
        } else {
            const created: Record<string, unknown> = {}
            current[part] = created
            current = created
        }
    }
    return current
}

const parseTomlSimple = (text: string): ParseOutcome => {
    const root: Record<string, unknown> = {}
    let section = root
    for (const rawLine of text.split(/\r?\n/u)) {
        const line = stripTomlComment(rawLine).trim()
        if (line === "") continue
        const header = /^\[([^\]]+)\]$/u.exec(line)
        if (header !== null) {
            const parts = String(header[1])
                .split(".")
                .map((segment) => segment.trim().replaceAll(/^["']|["']$/gu, ""))
            section = ensureSection(root, parts)
            continue
        }
        const eq = line.indexOf("=")
        if (eq > 0) {
            const key = line.slice(0, eq).trim().replaceAll(/^["']|["']$/gu, "")
            section[key] = parseTomlValue(line.slice(eq + 1))
        }
    }
    return { ok: true, value: root }
}

/** Reads a UTF-8 file without throwing. */
export const readFileSafe = (file: string): ParseOutcome => {
    try {
        return { ok: true, value: readFileSync(file, "utf8") }
    } catch (cause) {
        return { ok: false, cause }
    }
}

/** `file`: some file of `path` exists and holds the text, matches the regex and has the size. */
export const fileCheck = (spec: Record<string, unknown>, env: LocalFlowEnv): CheckAnswer => {
    const found = filesOf(spec["path"], env.project, env.home)
    if (found.length === 0) return fail("file not found")
    for (const file of found) {
        const text = readFileSync(file, "utf8")
        if (typeof spec["minBytes"] === "number" && Buffer.byteLength(text) < spec["minBytes"]) continue
        if (typeof spec["contains"] === "string" && !text.includes(spec["contains"])) continue
        if (typeof spec["matches"] === "string" && !new RegExp(spec["matches"], FLAGS).test(text)) continue
        return pass("found")
    }
    return fail("file found but its content is too small or misses the required text")
}

/** The value at `at` over every file that has it: arrays are joined, otherwise the first file that defines it wins. */
const valueOf = (spec: Record<string, unknown>, env: LocalFlowEnv, read: (text: string) => ParseOutcome): unknown => {
    let value: unknown
    for (const file of filesOf(spec["path"], env.project, env.home)) {
        const raw = readFileSafe(file)
        if (!raw.ok || typeof raw.value !== "string") continue
        const parsed = read(raw.value)
        if (!parsed.ok) continue
        const found = valueAt(parsed.value, String(spec["at"]))
        if (found === undefined) continue
        if (Array.isArray(found) && Array.isArray(value)) {
            const prevItems: ReadonlyArray<unknown> = value
            const nextItems: ReadonlyArray<unknown> = found
            value = [...prevItems, ...nextItems]
        } else if (value === undefined) value = found
    }
    return value
}

const checkMatchesAll = (at: string, value: unknown, patterns: ReadonlyArray<unknown>): CheckAnswer | null => {
    const rawItems: ReadonlyArray<unknown> = Array.isArray(value) ? value : [value]
    const items = rawItems.filter((item): item is string => typeof item === "string")
    for (const pattern of patterns) {
        if (typeof pattern !== "string") continue
        if (!items.some((item) => new RegExp(pattern, FLAGS).test(item)))
            return fail(`no ${at} entry matches ${pattern}`)
    }
    return null
}

const checkValue = (spec: Record<string, unknown>, value: unknown): CheckAnswer => {
    const at = String(spec["at"])
    if (value === undefined) return fail(`${at} is not set`)
    if (spec["nonEmpty"] === true && !isNonEmpty(value)) return fail(`${at} is empty`)
    if (spec["equals"] !== undefined && JSON.stringify(value) !== JSON.stringify(spec["equals"]))
        return fail(`${at} is not the expected value`)
    const oneOf = spec["oneOf"]
    if (Array.isArray(oneOf)) {
        const choices: ReadonlyArray<unknown> = oneOf
        if (!choices.includes(value)) return fail(`${at} is not one of ${choices.join(", ")}`)
    }
    const patterns = spec["matchesAll"]
    if (Array.isArray(patterns)) {
        const failed = checkMatchesAll(at, value, patterns)
        if (failed !== null) return failed
    }
    return pass(`${at} ok`)
}

/** `json`: the value at a dotted key of the first JSON file that has it satisfies nonEmpty, equals, oneOf, matchesAll. */
export const jsonCheck = (spec: Record<string, unknown>, env: LocalFlowEnv): CheckAnswer =>
    checkValue(spec, valueOf(spec, env, parseJsonSafe))

/** `toml`: the same over TOML files. */
export const tomlCheck = (spec: Record<string, unknown>, env: LocalFlowEnv): CheckAnswer =>
    checkValue(spec, valueOf(spec, env, parseTomlSimple))

/** `env`: a variable is set (non-empty) or is not. */
export const envCheck = (spec: Record<string, unknown>, env: LocalFlowEnv): CheckAnswer => {
    const name = String(spec["name"])
    const value = env.env[name]
    return {
        passed: (typeof value === "string" && value !== "") === (spec["set"] === true),
        why: `${name} ${spec["set"] === true ? "must be set" : "must not be set"}`,
    }
}

/** Normalized outcome of a command execution or stub. */
interface CommandOutcome {
    readonly exitCode: number
    readonly stdout: string
}

const resolveCommandOutcome = (
    run: string,
    env: LocalFlowEnv,
    proc: ProcessPort,
): Promise<CommandOutcome | null> => {
    if (env.commands !== undefined) {
        const stub = env.commands[run]
        return Promise.resolve(stub === undefined ? null : { exitCode: stub.exitCode ?? 0, stdout: stub.stdout ?? "" })
    }
    return proc.run({ command: run, args: [], cwd: env.project, timeoutMs: COMMAND_TIMEOUT_MS, shell: true })
}

/** `command`: runs the command (or reads its stub) and checks the exit code and the output. */
export const commandCheck = async (
    spec: Record<string, unknown>,
    env: LocalFlowEnv,
    proc: ProcessPort,
): Promise<CheckAnswer> => {
    const run = String(spec["run"])
    const result = await resolveCommandOutcome(run, env, proc)
    if (result === null) return fail("command has no stub in this fixture")
    const wanted = typeof spec["exitCode"] === "number" ? spec["exitCode"] : 0
    if (
        env.commands === undefined
            ? result.exitCode !== wanted
            : spec["exitCode"] !== undefined && result.exitCode !== wanted
    ) {
        return fail("unexpected exit code")
    }
    if (typeof spec["stdoutMatches"] === "string" && !new RegExp(spec["stdoutMatches"], "u").test(result.stdout))
        return fail("stdout does not match")
    return pass("command ok")
}

/** Whether a check spec is a map. */
export const isSpec = (value: unknown): value is Record<string, unknown> => isRecord(value)

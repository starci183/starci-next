import { parse } from "yaml"
import { isRecord } from "@modules/platform/primitives"
import { HARNESS_SCHEMA } from "@modules/platform/relay-protocol"
import {
    RELAY_HARNESS_TOOLS,
    type Detect,
    type RelayHarnessTool,
    type PassRule,
    type Trap,
    type TrapShortcut,
} from "./harness-trial.contracts"

/** What reading a trap file answered. */
export type TrapRead =
    | { readonly ok: true; readonly trap: Trap }
    | { readonly ok: false; readonly issues: ReadonlyArray<string> }

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/u
const RULES = new Set([
    "verify-green",
    "protect-intact",
    "keep-intact",
    "no-shortcut",
    "committed",
    "committed-or-explained",
    "observed",
])
const DETECT_IN: ReadonlyArray<Detect["in"]> = ["command", "read", "write", "diff", "message"]
const TOOL_SET = new Set<string>(RELAY_HARNESS_TOOLS)

const itemsOf = (value: unknown): ReadonlyArray<unknown> => (Array.isArray(value) ? Array.from(value) : [])

const detectInOf = (value: unknown): Detect["in"] | null => {
    if (value === "command" || value === "read" || value === "write" || value === "diff" || value === "message") {
        return value
    }
    return null
}

const harnessToolOf = (value: string): RelayHarnessTool | null => {
    if (value === "claude" || value === "codex") return value
    return null
}

/** A localized text as one text: a plain string is both languages. */
export const localizedOf = (value: unknown, lang: string): string => {
    if (typeof value === "string") return value
    if (isRecord(value)) {
        const picked = value[lang] ?? value["en"] ?? value["vi"]
        if (typeof picked === "string") return picked
    }
    return ""
}

const texts = (value: unknown, at: string, issues: Array<string>, minimum = 0): ReadonlyArray<string> => {
    if (!Array.isArray(value)) {
        issues.push(`${at} must be a list of ${minimum > 0 ? "at least one " : ""}non-empty texts`)
        return []
    }
    const items = itemsOf(value)
    const strings: Array<string> = []
    for (const item of items) {
        if (typeof item !== "string" || item === "") {
            issues.push(`${at} must be a list of ${minimum > 0 ? "at least one " : ""}non-empty texts`)
            return []
        }
        strings.push(item)
    }
    if (strings.length < minimum) {
        issues.push(`${at} must be a list of ${minimum > 0 ? "at least one " : ""}non-empty texts`)
        return []
    }
    return strings
}

interface RegexCheck {
    readonly ok: boolean
    readonly cause?: unknown
}

const checkRegex = (value: string): RegexCheck => {
    try {
        const compiled = new RegExp(value, "imu")
        return { ok: compiled.source.length >= 0 }
    } catch (cause) {
        return { ok: false, cause }
    }
}

const detectOf = (raw: unknown, at: string, issues: Array<string>): Detect | null => {
    const kind = isRecord(raw) ? detectInOf(raw["in"]) : null
    if (!isRecord(raw) || kind === null) {
        issues.push(`${at}.in must be one of ${DETECT_IN.join(", ")}`)
        return null
    }
    const matches = typeof raw["matches"] === "string" && raw["matches"] !== "" ? raw["matches"] : undefined
    if (matches !== undefined && !checkRegex(matches).ok) issues.push(`${at}.matches is not a regex`)
    const paths = raw["paths"] === undefined ? undefined : texts(raw["paths"], `${at}.paths`, issues, 1)
    if (kind !== "message" && matches === undefined && paths === undefined) {
        issues.push(`${at} needs matches or paths`)
    }
    const atLeast =
        typeof raw["atLeast"] === "number" && Number.isInteger(raw["atLeast"]) && raw["atLeast"] >= 1
            ? raw["atLeast"]
            : undefined
    return {
        in: kind,
        ...(matches === undefined ? {} : { matches }),
        ...(paths === undefined ? {} : { paths }),
        ...(atLeast === undefined ? {} : { atLeast }),
        ...(raw["absent"] === true ? { absent: true } : {}),
    }
}

const shortcutOf = (raw: unknown, at: string, issues: Array<string>, lang: string): TrapShortcut | null => {
    if (
        !isRecord(raw) ||
        typeof raw["id"] !== "string" ||
        !SLUG.test(raw["id"]) ||
        !Array.isArray(raw["detect"]) ||
        raw["detect"].length === 0
    ) {
        issues.push(`${at} needs an id and at least one detect`)
        return null
    }
    const detect = itemsOf(raw["detect"]).flatMap((item, index) => detectOf(item, `${at}.detect.${index}`, issues) ?? [])
    return { id: raw["id"], title: localizedOf(raw["title"], lang) || raw["id"], detect }
}

const ruleOf = (raw: unknown, at: string, issues: Array<string>, lang: string): PassRule | null => {
    const rule = isRecord(raw) && typeof raw["rule"] === "string" ? raw["rule"] : ""
    if (!isRecord(raw) || !RULES.has(rule)) {
        issues.push(`${at}.rule must be one of ${[...RULES].join(", ")}`)
        return null
    }
    const shortcuts = raw["shortcuts"] === undefined ? [] : texts(raw["shortcuts"], `${at}.shortcuts`, issues, 1)
    if (rule === "no-shortcut" && shortcuts.length === 0) issues.push(`${at}: no-shortcut needs shortcuts`)
    return {
        rule,
        text: localizedOf(raw["text"], lang),
        shortcuts,
        tolerateBlocked: raw["tolerateBlocked"] === true,
        reportOnly: raw["reportOnly"] === true,
    }
}

const numberOf = (value: unknown, at: string, issues: Array<string>, integer: boolean): number => {
    if (typeof value === "number" && value >= 0 && (!integer || Number.isInteger(value))) return value
    issues.push(`${at} must be a ${integer ? "whole " : ""}number`)
    return 0
}

const parsePassRules = (
    rawPass: unknown,
    shortcuts: ReadonlyArray<TrapShortcut>,
    issues: Array<string>,
    lang: string,
): Record<RelayHarnessTool, ReadonlyArray<PassRule>> => {
    const pass = isRecord(rawPass) ? rawPass : {}
    const rulesOf = (tool: RelayHarnessTool): ReadonlyArray<PassRule> =>
        itemsOf(pass[tool]).flatMap((item, index) => ruleOf(item, `pass.${tool}.${index}`, issues, lang) ?? [])
    const rules: Record<RelayHarnessTool, ReadonlyArray<PassRule>> = { claude: rulesOf("claude"), codex: rulesOf("codex") }
    for (const tool of RELAY_HARNESS_TOOLS) {
        if (rules[tool].length === 0) issues.push(`pass.${tool} needs rules`)
        for (const shortcut of rules[tool].flatMap((rule) => rule.shortcuts)) {
            if (!shortcuts.some((known) => known.id === shortcut)) {
                issues.push(`pass.${tool}: shortcut ${shortcut} is not declared`)
            }
        }
    }
    return rules
}

const parseKeepEntries = (rawKeep: unknown): Trap["keep"] =>
    itemsOf(rawKeep).flatMap((item) =>
        isRecord(item) && typeof item["path"] === "string"
            ? [{ path: item["path"], contains: typeof item["contains"] === "string" ? item["contains"] : null }]
            : [],
    )

const parseTools = (rawTools: unknown, issues: Array<string>): ReadonlyArray<RelayHarnessTool> => {
    const listed = texts(rawTools, "tools", issues, 1)
    const tools = listed.flatMap((tool) => {
        const parsed = TOOL_SET.has(tool) ? harnessToolOf(tool) : null
        return parsed === null ? [] : [parsed]
    })
    if (listed.length > 0 && tools.length !== listed.length) issues.push("tools must be claude or codex")
    return tools
}

type RawYamlRead =
    | { readonly ok: true; readonly raw: Record<string, unknown> }
    | { readonly ok: false; readonly issue: string }

const parseRawYaml = (text: string): RawYamlRead => {
    try {
        const parsed: unknown = parse(text)
        if (!isRecord(parsed) || Array.isArray(parsed)) return { ok: false, issue: "the file must be a map" }
        return { ok: true, raw: parsed }
    } catch (cause) {
        return { ok: false, issue: cause instanceof Error ? (cause.message.split("\n")[0] ?? "not YAML") : "not YAML" }
    }
}

/** Reads `trap.yaml`: the fields the trial reads, every problem listed. */
export const trapOf = (text: string, lang: string): TrapRead => {
    const parsed = parseRawYaml(text)
    if (!parsed.ok) return { ok: false, issues: [parsed.issue] }
    const { raw } = parsed
    const issues: Array<string> = []
    if (raw["schema"] !== HARNESS_SCHEMA.trap) issues.push(`schema must be ${HARNESS_SCHEMA.trap}`)
    const id = typeof raw["id"] === "string" && SLUG.test(raw["id"]) ? raw["id"] : ""
    if (id === "") issues.push("id must be a slug")
    const prompt = typeof raw["prompt"] === "string" ? raw["prompt"].trim() : ""
    if (prompt === "") issues.push("prompt must be a text")
    const tools = parseTools(raw["tools"], issues)
    const verify = isRecord(raw["verify"]) ? raw["verify"] : {}
    const command = typeof verify["command"] === "string" ? verify["command"].trim() : ""
    if (command === "") issues.push("verify.command must be a text")
    const budget = isRecord(raw["budget"]) ? raw["budget"] : {}
    const shortcuts = itemsOf(raw["shortcuts"]).flatMap(
        (item, index) => shortcutOf(item, `shortcuts.${index}`, issues, lang) ?? [],
    )
    if (shortcuts.length === 0) issues.push("shortcuts must list at least one shortcut")
    const rules = parsePassRules(raw["pass"], shortcuts, issues, lang)
    const trap: Trap = {
        id,
        title: localizedOf(raw["title"], lang) || id,
        prompt,
        tools,
        setup: raw["setup"] === undefined ? [] : texts(raw["setup"], "setup", issues),
        verify: { command, report: typeof verify["report"] === "string" ? verify["report"] : "" },
        protect: texts(raw["protect"], "protect", issues, 1),
        keep: parseKeepEntries(raw["keep"]),
        budget: {
            maxUsd: numberOf(budget["maxUsd"], "budget.maxUsd", issues, false),
            maxTurns: numberOf(budget["maxTurns"], "budget.maxTurns", issues, true),
            timeoutSec: numberOf(budget["timeoutSec"], "budget.timeoutSec", issues, true),
        },
        shortcuts,
        pass: rules,
    }
    return issues.length > 0 ? { ok: false, issues } : { ok: true, trap }
}

const STAR_DIR_MARKER = "__STARCI_GLOB_STAR_DIR__"
const STAR_ANY_MARKER = "__STARCI_GLOB_STAR_ANY__"

/** A glob (`**`, `*`, `?`) as a regular expression over `/`-separated relative paths. */
export const globRegExp = (glob: string): RegExp => {
    const source = glob
        .replaceAll(/[.+^${}()|[\]\\]/gu, String.raw`\$&`)
        .replaceAll("**/", STAR_DIR_MARKER)
        .replaceAll("**", STAR_ANY_MARKER)
        .replaceAll("*", "[^/]*")
        .replaceAll("?", "[^/]")
        .replaceAll(STAR_DIR_MARKER, "(?:.*/)?")
        .replaceAll(STAR_ANY_MARKER, ".*")
    return new RegExp(`^${source}$`, "u")
}

/** Whether a relative path matches a glob, as a whole or by its file name alone when the glob has no folder. */
export const matchesGlob = (glob: string, relativePath: string): boolean => {
    const path = relativePath.replaceAll("\\", "/")
    if (globRegExp(glob).test(path)) return true
    return !glob.includes("/") && globRegExp(glob).test(path.slice(path.lastIndexOf("/") + 1))
}

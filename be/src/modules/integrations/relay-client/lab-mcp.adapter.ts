import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js"
import type { CaseEvent } from "@modules/platform/relay-protocol"
import {
    allowedConceptsOf,
    allowedSetOf,
    explainOf,
    NOT_YET,
    type ConceptGraphRead,
    type ConceptNode,
} from "./concept-graph.policy"
import type { CasesRun } from "./lab-case.cli"
import type { CaseEventSent } from "./lab-case-upload.cli"
import {
    caseStatusesOf,
    caseStatusOf,
    hintOf,
    hintsOpenedOf,
    HINT_LEVELS,
    inspectUrlOf,
    type HintLedger,
} from "./lab-case.policy"
import { caseOf, casesOf, type LabCase, type LabManifest } from "./lab-manifest.policy"
import {
    CASE_ID_TOOL_SCHEMA,
    EXPLAIN_TOOL_SCHEMA,
    HINT_TOOL_SCHEMA,
    INSPECT_TOOL_SCHEMA,
} from "./lab-mcp.schema"
import { scenarioCasesOf } from "./scenario-report.policy"

/** Result of running a case and reporting its outcome. */
export interface LabMcpCaseRunResult extends CasesRun {
    /** Upload status of the case event. */
    readonly upload: CaseEventSent
}

/** Last JUnit report read from disk. */
export interface LabMcpReport {
    /** Raw JUnit XML text. */
    readonly xml: string
    /** ISO timestamp when the report file was written. */
    readonly writtenAt: string
}

/** Response from a loopback inspect GET. */
export interface LabMcpGetResponse {
    /** HTTP status code, or 0 when unreachable. */
    readonly status: number
    /** Response body text. */
    readonly text: string
}

/** What the server needs from the machine; injected so a spec runs no tests, no network and no file writes. */
export interface LabMcpDeps {
    /** The lab's parsed manifest. */
    readonly manifest: LabManifest
    /** The concept graph read for this lab, or null when the lab has none. */
    readonly concepts: ConceptGraphRead | null
    /** Runs a case and every case before it, quietly, and uploads its `case.result`. */
    readonly runCase: (item: LabCase) => Promise<LabMcpCaseRunResult>
    /** Uploads a case event (a hint opened) through the offline queue. */
    readonly sendEvent: (event: CaseEvent) => Promise<CaseEventSent>
    /** The lab's last JUnit report and when it was written, or null. */
    readonly readReport: () => LabMcpReport | null
    /** The hint levels opened so far. */
    readonly readHints: () => HintLedger
    /** Records the hint levels opened. */
    readonly writeHints: (ledger: HintLedger) => void
    /** GETs a loopback url: its status and text. Status 0 means no answer. */
    readonly get: (url: string) => Promise<LabMcpGetResponse>
    /** The current instant (ISO), stamped on the events. */
    readonly now: () => string
    /** The relay version, the server's version. */
    readonly version: string
}

/** The most text an inspect answer carries. */
export const INSPECT_TEXT_MAX: number = 20_000

const json = (value: unknown): CallToolResult => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] })
const refused = (text: string): CallToolResult => ({ isError: true, content: [{ type: "text", text }] })

const READ_ONLY_ANNOTATIONS = { readOnlyHint: true, openWorldHint: false } as const
const MUTATING_ANNOTATIONS = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
} as const

const hintLevelOf = (level: number): 1 | 2 | 3 => {
    if (level === 1) return 1
    if (level === 2) return 2
    return 3
}

const caseViewOf = (item: LabCase): Record<string, unknown> => ({
    id: item.id,
    kind: item.kind,
    title: item.title,
    chaos: item.chaos ?? null,
    invariants: item.invariants,
    ...(item.kind === "unhappy"
        ? {
              teaches: item.teaches,
              hintLevels: item.hints.length,
              explain: item.mcp.explain,
              inspect: item.mcp.inspect,
          }
        : {}),
})

const allowedOf = (deps: LabMcpDeps): ReadonlyArray<ConceptNode> | null =>
    deps.concepts?.kind === "read" ? allowedConceptsOf(deps.concepts.graph, deps.manifest.concept) : null

const allowedNoteOf = (deps: LabMcpDeps): string => {
    if (deps.concepts === null) {
        return "The concept graph of this lab is missing (.starci/concepts.yaml, or --concepts <file>). Name only the lesson's own concept."
    }
    if (deps.concepts.kind === "invalid") {
        return `The concept graph of this lab is unreadable: ${deps.concepts.problem}. Name only the lesson's own concept.`
    }
    return ""
}

/** The server's instructions: how to help with this lab, and the REF RULE in words the model keeps to. */
export const labMcpInstructionsOf = (manifest: LabManifest, allowed: ReadonlyArray<ConceptNode> | null): string => {
    const words =
        allowed === null || allowed.length === 0
            ? manifest.concept
            : allowed.map((node) => [node.term, ...node.keywords].join(", ")).join("; ")
    return [
        `StarCi lab ${manifest.lab}, lesson ${manifest.lessonId} (concept: ${manifest.concept}).`,
        `The learner edits one file: ${manifest.learnerFile}. Help them reason about it; do not write the whole fix for them.`,
        "Start with lesson_context, then case_list. case_run runs a case and every case before it; case_status says which invariant failed, with expected and actual.",
        "inspect reads the running stack's own views (only the ones the lab declares). hint opens hint levels one at a time, in order; ask the learner before opening one, because every level opened is recorded.",
        `REF RULE: name only these concepts and their words: ${words}. Never name, suggest or tease any other concept (a pattern, a tool or a technique the lesson has not reached), even when it would fix the case faster. explain answers "${NOT_YET}" for any other term; when it does, do not explain the term yourself.`,
    ].join("\n")
}

const registerContextAndListTools = (
    server: McpServer,
    deps: LabMcpDeps,
    allowed: ReadonlyArray<ConceptNode> | null,
): void => {
    const { manifest } = deps
    server.registerTool(
        "lesson_context",
        {
            title: "Lesson context",
            description:
                "The lab the learner works in: its lesson and concept, the services and dependencies of the stack, the one file the learner edits, every case in teaching order, the read-only views inspect may call, and the concepts you may name (the REF RULE).",
            inputSchema: {},
            annotations: READ_ONLY_ANNOTATIONS,
        },
        () =>
            json({
                lab: manifest.lab,
                lessonId: manifest.lessonId,
                concept: manifest.concept,
                learnerFile: manifest.learnerFile,
                stack: {
                    language: manifest.stack.language,
                    runtime: manifest.stack.runtime,
                    test: manifest.stack.test,
                    services: manifest.stack.services,
                    deps: manifest.stack.deps,
                },
                cases: casesOf(manifest).map((item) => caseViewOf(item)),
                inspect: manifest.mcp.inspect.map((view) => ({ id: view.id, url: view.url })),
                allowedConcepts: allowed === null ? [] : allowedSetOf(allowed),
                rule:
                    allowed === null
                        ? allowedNoteOf(deps)
                        : "Name only the allowedConcepts and their keywords. Any other concept is not taught yet: do not name it.",
            }),
    )

    server.registerTool(
        "case_list",
        {
            title: "Cases",
            description:
                "Every case in teaching order (happy first, then unhappy), with its state in the last test run (green, red, not-run) and the hint levels opened.",
            inputSchema: {},
            annotations: READ_ONLY_ANNOTATIONS,
        },
        () => {
            const report = deps.readReport()
            const hints = deps.readHints()
            const statuses = caseStatusesOf(casesOf(manifest), report?.xml ?? null)
            return json({
                reportWrittenAt: report?.writtenAt ?? null,
                cases: casesOf(manifest).map((item, index) => ({
                    id: item.id,
                    kind: item.kind,
                    title: item.title,
                    state: statuses[index]?.state ?? "not-run",
                    hintsOpened: hints[item.id] ?? 0,
                })),
            })
        },
    )
}

const registerCaseTools = (server: McpServer, deps: LabMcpDeps, unknown: (id: string) => CallToolResult): void => {
    const { manifest } = deps
    server.registerTool(
        "case_run",
        {
            title: "Run a case",
            description:
                "Runs the lab's tests for this case and every case before it (a fix must not break an earlier case), then answers each one's state, failing invariant and expected/actual.",
            inputSchema: CASE_ID_TOOL_SCHEMA,
            annotations: MUTATING_ANNOTATIONS,
        },
        async ({ id }) => {
            const item = caseOf(manifest, id)
            if (item === undefined) return unknown(id)
            const run = await deps.runCase(item)
            return json({
                id,
                exitCode: run.exitCode,
                durationMs: run.durationMs,
                cases: run.statuses,
                reported: run.upload,
            })
        },
    )

    server.registerTool(
        "case_status",
        {
            title: "Case status",
            description:
                "What the last test run says about one case: green, red or not-run, the failing tests, the invariant that broke, and expected/actual from the failing assertion. Runs nothing.",
            inputSchema: CASE_ID_TOOL_SCHEMA,
            annotations: READ_ONLY_ANNOTATIONS,
        },
        ({ id }) => {
            if (caseOf(manifest, id) === undefined) return unknown(id)
            const report = deps.readReport()
            return json({
                reportWrittenAt: report?.writtenAt ?? null,
                ...caseStatusOf(report === null ? [] : scenarioCasesOf(report.xml), id),
            })
        },
    )
}

const registerSupportTools = (
    server: McpServer,
    deps: LabMcpDeps,
    allowed: ReadonlyArray<ConceptNode> | null,
    unknown: (id: string) => CallToolResult,
): void => {
    const { manifest } = deps
    server.registerTool(
        "inspect",
        {
            title: "Inspect the running stack",
            description: `Reads one read-only view of the learner's running stack. Views: ${
                manifest.mcp.inspect.map((view) => `${view.id} (${view.url})`).join("; ") || "none"
            }. Fill each {placeholder} through params, e.g. {"orderId": "o-1"}.`,
            inputSchema: INSPECT_TOOL_SCHEMA,
            annotations: READ_ONLY_ANNOTATIONS,
        },
        async ({ id, params }) => {
            const filled = inspectUrlOf(manifest, id, params)
            if (filled.kind === "unknown-view") {
                return refused(`No view ${id}. Views: ${manifest.mcp.inspect.map((view) => view.id).join(", ")}`)
            }
            if (filled.kind === "bad-params") {
                return refused(
                    `Params: missing ${filled.missing.join(", ") || "none"}; not id-shaped ${filled.invalid.join(", ") || "none"}.`,
                )
            }
            const answer = await deps.get(filled.url)
            if (answer.status === 0) return refused(`${filled.url} did not answer. Is the lab's stack up?`)
            return json({ url: filled.url, status: answer.status, body: answer.text.slice(0, INSPECT_TEXT_MAX) })
        },
    )

    server.registerTool(
        "hint",
        {
            title: "Hint",
            description: `Opens hint level 1 to ${HINT_LEVELS} of an unhappy case, strictly in order; an open level is shown again for free. Every level opened is recorded and reported with the learner's submission, so ask the learner first.`,
            inputSchema: HINT_TOOL_SCHEMA,
            annotations: MUTATING_ANNOTATIONS,
        },
        async ({ caseId, level }) => {
            const item = caseOf(manifest, caseId)
            if (item === undefined) return unknown(caseId)
            const answer = hintOf(item, level, deps.readHints())
            if (answer.kind === "no-hints") return refused(`${caseId} is a happy case; it has no hints.`)
            if (answer.kind === "out-of-range") return refused(`Levels are 1 to ${HINT_LEVELS}.`)
            if (answer.kind === "locked") return refused(`Open level ${answer.next} first.`)
            if (answer.kind === "unlocked") {
                deps.writeHints(answer.ledger)
                await deps.sendEvent({
                    type: "case.hint",
                    lessonId: manifest.lessonId,
                    caseId,
                    level: hintLevelOf(answer.level),
                    at: deps.now(),
                })
            }
            const opened = answer.kind === "unlocked" ? answer.ledger : deps.readHints()
            return json({ caseId, level: answer.level, hint: answer.text, hintsOpened: hintsOpenedOf(opened) })
        },
    )

    server.registerTool(
        "explain",
        {
            title: "Explain a term",
            description: `Explains a concept or keyword from the concept graph, only within what this lesson has reached; any other term answers "${NOT_YET}".`,
            inputSchema: EXPLAIN_TOOL_SCHEMA,
            annotations: READ_ONLY_ANNOTATIONS,
        },
        ({ term }) => {
            if (allowed === null) return refused(allowedNoteOf(deps))
            const answer = explainOf(allowed, term)
            return answer.kind === "explained" ? json(answer) : json({ term, answer: NOT_YET })
        },
    )
}

/** Builds the lab MCP server over its dependencies. */
export const labMcpServerOf = (deps: LabMcpDeps): McpServer => {
    const { manifest } = deps
    const allowed = allowedOf(deps)
    const server = new McpServer(
        { name: `starci-lab-${manifest.lab}`, version: deps.version },
        { instructions: labMcpInstructionsOf(manifest, allowed) },
    )
    const caseIds = casesOf(manifest).map((item) => item.id)
    const unknown = (id: string): CallToolResult => refused(`No case ${id}. Cases: ${caseIds.join(", ")}`)
    registerContextAndListTools(server, deps, allowed)
    registerCaseTools(server, deps, unknown)
    registerSupportTools(server, deps, allowed, unknown)
    return server
}

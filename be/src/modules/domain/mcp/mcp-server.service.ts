import { Injectable } from "@nestjs/common"
import { McpServer, ResourceTemplate, type CallToolResult } from "@modules/integrations/relay-client"
import { DomainError } from "@modules/platform/errors"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import { McpTutorService } from "./mcp-tutor.service"
import { explainInvariantPrompt, fixScenarioPrompt, whyScenarioRedPrompt } from "./mcp-prompts.policy"
import {
    MCP_FILE_PATH_SCHEMA,
    MCP_GUARDS_OFF_SCHEMA,
    MCP_INVARIANT_SCHEMA,
    MCP_LESSON_ID_SCHEMA,
    MCP_LINE_NUMBER_SCHEMA,
    MCP_LOCALE_SCHEMA,
    MCP_PART_SCHEMA,
    MCP_PROMPT_LOCALE_SCHEMA,
    MCP_QUERY_SCHEMA,
    MCP_SEARCH_MODE_SCHEMA,
    MCP_SECTION_NUMBER_SCHEMA,
    MCP_SLUG_SCHEMA,
} from "./mcp-server.schema"

/** Nullable lesson scope for a per-request MCP server. */
export type McpLessonScope = string | null

/** A resource template variable value as passed by the MCP SDK. */
type ResourceVariable = string | ReadonlyArray<string> | undefined

/** Tool annotations shared by read-only MCP tools. */
const READ_ONLY_ANNOTATIONS = { readOnlyHint: true, openWorldHint: false } as const

const one = (value: ResourceVariable): string => {
    if (Array.isArray(value)) return String(value[0] ?? "")
    return String(value ?? "")
}

/** The MCP server name of a session scoped to one lesson: `starci-<lesson id>`, the key a learner pastes into the client config. */
export const lessonMcpNameOf = (lessonId: string): string => `starci-${lessonId}`

/** True when a lesson id could be one (the slug the tools take). */
export const isMcpLessonId = (value: string): boolean => /^[a-z0-9][a-z0-9-]{0,99}$/u.test(value)

/**
 * The lesson a tool acts on. A session scoped to one lesson (`/mcp/l/<lesson id>`) answers that lesson when the tool names none and
 * refuses any other; an unscoped session needs the id.
 */
const lessonIn = (scope: McpLessonScope, id: string | undefined): string => {
    if (scope === null) {
        if (id === undefined) throw new McpError({ code: McpErrorCode.LessonRequired })
        return id
    }
    if (id !== undefined && id !== scope) throw new McpError({ code: McpErrorCode.LessonOutOfScope })
    return scope
}

const json = (value: unknown): CallToolResult => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] })

/** A refusal the learner's AI can read: the domain code, never a stack. Anything else is rethrown as an internal error. */
const refusal = (error: unknown): CallToolResult => {
    if (error instanceof DomainError) return { isError: true, content: [{ type: "text", text: String(error.code) }] }
    throw new McpError({ code: McpErrorCode.SourceUnavailable, cause: error })
}

const act = async (run: () => Promise<unknown>): Promise<CallToolResult> => {
    try {
        return json(await run())
    } catch (error) {
        return refusal(error)
    }
}

/** One prompt text payload returned to the MCP SDK. */
interface PromptMessageContent {
    readonly type: "text"
    readonly text: string
}

/** One user prompt message returned to the MCP SDK. */
interface PromptMessageItem {
    readonly role: "user"
    readonly content: PromptMessageContent
}

/** Prompt result returned to the MCP SDK. */
interface PromptMessageResult {
    readonly [key: string]: unknown
    readonly messages: Array<PromptMessageItem>
}

const promptMessageOf = (text: string): PromptMessageResult => ({
    messages: [{ role: "user" as const, content: { type: "text" as const, text } }],
})

/** Port implemented by the MCP server factory so its name matches the Nest service convention. */
export interface ServerFactory {
    /** Builds the MCP server for one learner, scoped to one lesson when a lesson id is given. */
    create(learnerId: string, lessonId?: McpLessonScope): McpServer
}

@Injectable()
/**
 * Builds one MCP server for one learner: the resources, tools and prompts of the StarCi Next lesson companion, every handler
 * closed over that learner's id, so a call can only ever act for the signed-in owner of the access token. The server is cheap
 * and made per request (stateless Streamable HTTP).
 */
export class McpServerService implements ServerFactory {
    constructor(private readonly tutor: McpTutorService) {}

    /**
     * The server for a learner. With a lesson (`/mcp/l/<lesson id>`, the MCP of one lesson) the server is named `starci-<lesson id>`,
     * every lesson tool reads that lesson when it names none and refuses any other.
     */
    create(learnerId: string, lessonId: McpLessonScope = null): McpServer {
        const server = new McpServer({
            name: lessonId === null ? "starci-next" : lessonMcpNameOf(lessonId),
            version: "1.0.0",
        })
        this.resources(server, learnerId, lessonId)
        this.lessonTools(server, learnerId, lessonId)
        this.codeTools(server, learnerId, lessonId)
        this.scenarioTools(server, learnerId, lessonId)
        this.prompts(server)
        return server
    }

    private resources(server: McpServer, learnerId: string, scope: McpLessonScope): void {
        server.registerResource(
            "lesson-outline",
            new ResourceTemplate("lesson://{id}/outline", { list: undefined }),
            {
                title: "Lesson outline",
                description: "Title, outcomes and the sections of a lesson; locked ones have no text.",
                mimeType: "application/json",
            },
            async (uri, variables) => ({
                contents: [
                    {
                        uri: uri.href,
                        mimeType: "application/json",
                        text: JSON.stringify(
                            await this.tutor.outline(learnerId, lessonIn(scope, one(variables.id)), "vi"),
                            null,
                            2,
                        ),
                    },
                ],
            }),
        )
        server.registerResource(
            "lesson-section",
            new ResourceTemplate("lesson://{id}/section/{n}", { list: undefined }),
            {
                title: "Lesson section",
                description: "One unlocked section of the lesson, in Vietnamese.",
                mimeType: "text/markdown",
            },
            async (uri, variables) => ({
                contents: [
                    {
                        uri: uri.href,
                        mimeType: "text/markdown",
                        text: (
                            await this.tutor.section(
                                learnerId,
                                lessonIn(scope, one(variables.id)),
                                Number(one(variables.n)),
                                "vi",
                            )
                        ).body,
                    },
                ],
            }),
        )
        server.registerResource(
            "lesson-repo-file",
            new ResourceTemplate("repo://{id}/{+path}", { list: undefined }),
            {
                title: "Lesson source file",
                description:
                    "A file of the lesson's repository at its pinned commit (first 1000 lines; use the read_file tool to page).",
                mimeType: "text/plain",
            },
            async (uri, variables) => ({
                contents: [
                    {
                        uri: uri.href,
                        mimeType: "text/plain",
                        text: (
                            await this.tutor.readFile(
                                learnerId,
                                lessonIn(scope, one(variables.id)),
                                one(variables.path),
                            )
                        ).text,
                    },
                ],
            }),
        )
    }

    private lessonTools(server: McpServer, learnerId: string, scope: McpLessonScope): void {
        const idSchema = scope === null ? MCP_LESSON_ID_SCHEMA : MCP_LESSON_ID_SCHEMA.optional()
        server.registerTool(
            "lesson",
            {
                title: "The lesson, in full",
                description:
                    "The whole lesson the learner may read, in full: every readable section with its headings (the article of part 1, the source explanation and architecture of part 2, the scenarios of part 3, the apply brief of part 4), the 5-question opener (the key and the explanations appear once the learner answered a question in the app), the invariants, the code walk, the scenarios with guards, commands and expected results (a hint only after the learner's own red run), and the challenge briefs and rubrics. A locked part has no text. Pass part to read one part only (all parts together are long).",
                inputSchema: { id: idSchema, locale: MCP_LOCALE_SCHEMA, part: MCP_PART_SCHEMA.optional() },
                annotations: READ_ONLY_ANNOTATIONS,
            },
            ({ id, locale, part }) =>
                act(() => this.tutor.lesson(learnerId, lessonIn(scope, id), locale, part ?? null)),
        )
        server.registerTool(
            "lesson_outline",
            {
                title: "Lesson outline",
                description:
                    "The outline of a lesson: sections (locked ones listed without text), their numbers and the learning outcomes.",
                inputSchema: { id: idSchema, locale: MCP_LOCALE_SCHEMA },
                annotations: READ_ONLY_ANNOTATIONS,
            },
            ({ id, locale }) => act(() => this.tutor.outline(learnerId, lessonIn(scope, id), locale)),
        )
        server.registerTool(
            "lesson_section",
            {
                title: "Lesson section",
                description: "The text of one unlocked section by its 1-based number from the outline.",
                inputSchema: { id: idSchema, n: MCP_SECTION_NUMBER_SCHEMA, locale: MCP_LOCALE_SCHEMA },
                annotations: READ_ONLY_ANNOTATIONS,
            },
            ({ id, n, locale }) => act(() => this.tutor.section(learnerId, lessonIn(scope, id), n, locale)),
        )
        server.registerTool(
            "search_lesson",
            {
                title: "Search the lesson",
                description:
                    "Search everything of the lesson the learner may read: article headings, opener questions, invariants, scenarios, code walk and challenges, in Vietnamese or English. Each hit has a path (section/<n>, scenario/<id>, opener/<id>...), a line range and its heading trail. Semantic by default when available, keywords otherwise.",
                inputSchema: {
                    id: idSchema,
                    query: MCP_QUERY_SCHEMA,
                    mode: MCP_SEARCH_MODE_SCHEMA,
                    locale: MCP_LOCALE_SCHEMA,
                },
                annotations: READ_ONLY_ANNOTATIONS,
            },
            ({ id, query, mode, locale }) =>
                act(() => this.tutor.searchLesson(learnerId, lessonIn(scope, id), locale, query, mode === "semantic")),
        )
        server.registerTool(
            "search_harness",
            {
                title: "Search the StarCi harness",
                description:
                    "Search the StarCi harness guides (Claude Code, Codex) and docs. Free for every learner. Semantic by default when available, keywords otherwise.",
                inputSchema: {
                    query: MCP_QUERY_SCHEMA,
                    mode: MCP_SEARCH_MODE_SCHEMA,
                    locale: MCP_LOCALE_SCHEMA,
                },
                annotations: READ_ONLY_ANNOTATIONS,
            },
            ({ query, mode, locale }) => act(() => this.tutor.searchHarness(locale, query, mode === "semantic")),
        )
    }

    private registerIdTool(
        server: McpServer,
        scope: McpLessonScope,
        name: string,
        title: string,
        description: string,
        run: (lessonId: string) => Promise<unknown>,
    ): void {
        const lessonIdIn = scope === null ? MCP_LESSON_ID_SCHEMA : MCP_LESSON_ID_SCHEMA.optional()
        server.registerTool(
            name,
            { title, description, inputSchema: { id: lessonIdIn }, annotations: READ_ONLY_ANNOTATIONS },
            ({ id }) => act(() => run(lessonIn(scope, id))),
        )
    }

    private codeTools(server: McpServer, learnerId: string, scope: McpLessonScope): void {
        const lessonIdIn = scope === null ? MCP_LESSON_ID_SCHEMA : MCP_LESSON_ID_SCHEMA.optional()
        const pin = (id: string | undefined): string => lessonIn(scope, id)
        server.registerTool(
            "read_file",
            {
                title: "Read a source file",
                description:
                    "Lines of any file of the lesson repository at its pinned commit (up to 1000 lines per call; when truncated is true, ask again from nextFrom). Use list_files to see the paths.",
                inputSchema: {
                    id: lessonIdIn,
                    path: MCP_FILE_PATH_SCHEMA,
                    from: MCP_LINE_NUMBER_SCHEMA,
                    to: MCP_LINE_NUMBER_SCHEMA,
                },
                annotations: READ_ONLY_ANNOTATIONS,
            },
            ({ id, path, from, to }) => act(() => this.tutor.readFile(learnerId, pin(id), path, from, to)),
        )
        this.registerIdTool(
            server,
            scope,
            "list_files",
            "List the source files",
            "Every readable file of the lesson repository at its pinned commit with its size and line count; read any of them with read_file.",
            (id) => this.tutor.listFiles(learnerId, id),
        )
        server.registerTool(
            "search_code",
            {
                title: "Search the source",
                description:
                    "Search the lesson repository at its pinned commit: every file is indexed by file and symbol, and a hit gives the path, the symbol and the line range to read. Semantic by default when available, keywords otherwise.",
                inputSchema: { id: lessonIdIn, query: MCP_QUERY_SCHEMA, mode: MCP_SEARCH_MODE_SCHEMA },
                annotations: READ_ONLY_ANNOTATIONS,
            },
            ({ id, query, mode }) =>
                act(() => this.tutor.searchCode(learnerId, lessonIn(scope, id), query, mode === "semantic")),
        )
    }

    private scenarioTools(server: McpServer, learnerId: string, scope: McpLessonScope): void {
        const lessonIdIn = scope === null ? MCP_LESSON_ID_SCHEMA : MCP_LESSON_ID_SCHEMA.optional()
        const pin = (id: string | undefined): string => lessonIn(scope, id)
        this.registerIdTool(
            server,
            scope,
            "list_scenarios",
            "List scenarios",
            "The scenarios of the lesson: the injected fault, the guards that can be switched off and the command to run.",
            (id) => this.tutor.scenarios(learnerId, id),
        )
        this.registerIdTool(
            server,
            scope,
            "my_runs",
            "My runs",
            "The learner's own recent scenario runs of the lesson with the result and the log tail, to explain why one is red.",
            (id) => this.tutor.myRuns(learnerId, id),
        )
        this.registerIdTool(
            server,
            scope,
            "invariants",
            "Invariants",
            "The invariants the learner has revealed so far, with where the code keeps each.",
            (id) => this.tutor.invariants(learnerId, id),
        )
        server.registerTool(
            "request_run",
            {
                title: "Request a scenario run",
                description:
                    "Ask the learner's own machine to run one scenario. The StarCi CLI shows the exact command and asks the learner to confirm; read the result with my_runs. If delivered is false, nothing was sent: tell the learner to run the returned command in their terminal (for a lab, in the folder of the lab).",
                inputSchema: {
                    id: lessonIdIn,
                    scenario: MCP_SLUG_SCHEMA,
                    guards_off: MCP_GUARDS_OFF_SCHEMA,
                },
                annotations: {
                    readOnlyHint: false,
                    destructiveHint: false,
                    idempotentHint: false,
                    openWorldHint: false,
                },
            },
            ({ id, scenario, guards_off }) =>
                act(() => this.tutor.requestRun(learnerId, pin(id), scenario, guards_off)),
        )
    }

    private prompts(server: McpServer): void {
        const lesson = { lesson: MCP_LESSON_ID_SCHEMA, locale: MCP_PROMPT_LOCALE_SCHEMA }
        server.registerPrompt(
            "fix_scenario",
            {
                title: "Fix a red scenario",
                description: "Diagnose, explain the invariant, propose a change, then check with request_run.",
                argsSchema: { ...lesson, scenario: MCP_SLUG_SCHEMA },
            },
            ({ lesson: id, scenario, locale }) => promptMessageOf(fixScenarioPrompt(locale ?? "vi", id, scenario)),
        )
        server.registerPrompt(
            "explain_invariant",
            {
                title: "Where does this law live",
                description: "Explain where an invariant lives in the code.",
                argsSchema: { ...lesson, invariant: MCP_INVARIANT_SCHEMA },
            },
            ({ lesson: id, invariant, locale }) =>
                promptMessageOf(explainInvariantPrompt(locale ?? "vi", id, invariant)),
        )
        server.registerPrompt(
            "why_scenario_red",
            {
                title: "Why is it red",
                description: "Explain why a scenario is red on the learner's machine.",
                argsSchema: { ...lesson, scenario: MCP_SLUG_SCHEMA },
            },
            ({ lesson: id, scenario, locale }) => promptMessageOf(whyScenarioRedPrompt(locale ?? "vi", id, scenario)),
        )
    }
}

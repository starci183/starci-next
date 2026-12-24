import { TestWorldError, TestWorldErrorCode } from "@starci/test-world"
import { eachInOrder } from "@modules/platform/primitives"
import { createWorldMcpTokenSecret, seedMcpCompanionFixture } from "../../fixtures/builders/mcp.builder"
import { useTestWorld } from "../../world/use-test-world"

const LESSON = "outbox-demo"
/** The content commit the lesson version is stored at: the pin every source file is read at. */
const COMMIT = "abc1234def5678abc1234def5678abc1234def56"
const FREE = "5c1a0000-0000-4000-8000-0000000000b1"
const PREMIUM = "5c1a0000-0000-4000-8000-0000000000b2"

interface SectionDraft {
    readonly id: string
    readonly title: string
    readonly phase: string
    readonly sortIndex: number
    readonly body: string
}

interface McpRpcContentEntry {
    readonly text?: string
}

interface McpRpcResult {
    readonly isError?: boolean
    readonly content?: ReadonlyArray<McpRpcContentEntry>
}

interface McpRpcEnvelope {
    readonly result?: McpRpcResult
}

interface ToolAnswer {
    readonly status: number
    readonly isError: boolean
    readonly text: string
}

type AskTool = (token: string, name: string, args: Record<string, unknown>) => Promise<ToolAnswer>

const section = (id: string, title: string, phase: string, sortIndex: number, body: string): SectionDraft => ({
    id,
    title,
    phase,
    sortIndex,
    body,
})

const essentialOf = (locale: "vi" | "en") => ({
    opener: [
        {
            id: "q1",
            prompt: `Why a key? ${locale}`,
            choices: ["Speed", "One effect"],
            correctIndex: 1,
            explanation: "ANSWERKEY one effect",
            choiceExplanations: ["ANSWERKEY wrong", "ANSWERKEY right"],
        },
        {
            id: "q2",
            prompt: "What does the outbox hold?",
            choices: ["A cache", "A row in the same transaction"],
            correctIndex: 1,
            explanation: "UNANSWEREDKEY",
            choiceExplanations: ["UNANSWEREDKEY a", "UNANSWEREDKEY b"],
        },
    ],
    source: { langs: ["typescript"] },
    invariants: [{ id: "one-effect", text: "One effect" }],
    architecture: null,
    codeWalk: [],
    scenarios: [
        {
            id: "dup",
            title: "Duplicate",
            fault: "send twice",
            brief: "send twice",
            command: "npm test -- --scenario dup",
            expected: "one credit EXPECTEDTEXT",
            invariant: "one-effect",
            concepts: [],
            guards: [{ name: "key", env: "GUARD_KEY", off: "off" }],
            hint: "HINTTEXT",
        },
    ],
    challenges: [
        {
            id: "easy",
            level: "easy",
            title: "Easy",
            brief: "BRIEFTEXT",
            rubric: [{ id: "r1", criterion: "Keys the retry", points: 100 }],
            hidden: [
                {
                    id: "easy-hidden",
                    title: "HIDDENSCENARIO",
                    brief: "HIDDENSCENARIO",
                    concepts: [],
                    command: "npm test",
                    files: [{ path: "t.ts", from: "hidden/t.ts", content: "HIDDENTEST SOLUTIONTEXT" }],
                },
            ],
            questions: [
                { id: "e1", prompt: "Essence?", choices: ["x", "y"], correctIndex: 1, explanation: "ESSENCEKEY" },
            ],
        },
    ],
})

const documentOf = (locale: "vi" | "en") => ({
    title: "Outbox",
    description: "d",
    body: "overview",
    learningOutcomes: [],
    prerequisites: [],
    references: [],
    retrieval: [],
    sections: [
        section(
            "1-essential",
            "Essence",
            "explain",
            1,
            "# Essence\n\nSend once FREETEXT\n\n## Why\n\nBecause the ACK can be lost",
        ),
        section("2-source", "Source", "explore", 2, "# Source\n\nPREMIUMSOURCE the relay claims rows"),
        section("3-scenarios", "Scenarios", "apply", 3, "# Scenarios\n\nPREMIUMSCENARIOS"),
        section("4-apply", "Apply", "reflect", 4, "# Apply\n\nPREMIUMAPPLY"),
    ],
    essential: essentialOf(locale),
})

const CONTENT = {
    locales: { vi: documentOf("vi"), en: documentOf("en") },
    workspace: null,
    files: [],
    sourceCode: [
        { path: "src/claim.ts", content: "export const claim = () => 'claims rows with a lease'\n" },
        { path: "src/partner.ts", content: "// the idempotency key is the event id\nexport const key = 1\n" },
        { path: "hidden/solution.ts", content: "SOLUTIONTEXT" },
        { path: "package-lock.json", content: `{ "lock": "${"x".repeat(300)}" }\n` },
    ],
}

/** Every word that must never reach a learner's AI. */
const NEVER = ["HIDDENSCENARIO", "HIDDENTEST", "SOLUTIONTEXT", "ESSENCEKEY", "UNANSWEREDKEY"]

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value)

const parseJsonObject = (text: string): Record<string, unknown> => {
    try {
        const parsed: unknown = JSON.parse(text)
        if (!isRecord(parsed)) {
            throw new TestWorldError({
                code: TestWorldErrorCode.NotDeclared,
                params: { detail: `expected JSON object: ${text}` },
            })
        }
        return parsed
    } catch (cause) {
        if (cause instanceof TestWorldError) throw cause
        throw new TestWorldError({
            code: TestWorldErrorCode.NotDeclared,
            params: { detail: `invalid MCP JSON payload: ${text}` },
            cause,
        })
    }
}

const arrayOfRecords = (value: unknown): ReadonlyArray<Record<string, unknown>> =>
    Array.isArray(value) ? value.filter(isRecord) : []

const joinedBodiesOf = (sections: ReadonlyArray<Record<string, unknown>>): string =>
    sections.map((each) => (typeof each["body"] === "string" ? each["body"] : "")).join("\n")

const expectClean = (answer: ToolAnswer): void => {
    for (const word of NEVER) expect(answer.text).not.toContain(word)
}

const registerFreeTierCase = (ask: AskTool, free: string): void => {
    it("gives a free learner Essence in full, the opener without its key, and nothing of the Premium parts", async () => {
        const answer = await ask(free, "lesson", { id: LESSON })
        const lesson = parseJsonObject(answer.text)
        const sections = arrayOfRecords(lesson["sections"])
        const opener = arrayOfRecords(lesson["opener"])
        expect(lesson["lockedParts"]).toEqual(["2-source", "3-scenarios", "4-apply"])
        expect(sections[0]?.["body"]).toContain("FREETEXT")
        expect(sections[1]?.["body"]).toBeNull()
        expect(opener.map((question) => question["answered"])).toEqual([false, false])
        for (const word of [
            "PREMIUMSOURCE",
            "PREMIUMSCENARIOS",
            "PREMIUMAPPLY",
            "EXPECTEDTEXT",
            "BRIEFTEXT",
            "HINTTEXT",
            "ANSWERKEY",
        ])
            expect(answer.text).not.toContain(word)
        expectClean(answer)
        const premiumCalls: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
            ["read_file", { id: LESSON, path: "src/claim.ts" }],
            ["list_files", { id: LESSON }],
            ["list_scenarios", { id: LESSON }],
        ]
        await eachInOrder(premiumCalls, async ([name, args]) => {
            const refused = await ask(free, name, args)
            expect(refused).toMatchObject({ isError: true, text: "MCP_PREMIUM_REQUIRED" })
        })
    })
}

const registerPremiumTierCase = (ask: AskTool, premium: string): void => {
    it("gives a Premium learner every part, every readable source file, a search over both, and the key of the opener question they answered", async () => {
        const answer = await ask(premium, "lesson", { id: LESSON, locale: "vi" })
        const lesson = parseJsonObject(answer.text)
        const sections = arrayOfRecords(lesson["sections"])
        const scenarios = arrayOfRecords(lesson["scenarios"])
        const challenges = arrayOfRecords(lesson["challenges"])
        const opener = arrayOfRecords(lesson["opener"])
        expect(lesson["lockedParts"]).toEqual([])
        expect(joinedBodiesOf(sections)).toContain("PREMIUMSOURCE")
        expect(scenarios[0]).toMatchObject({ id: "dup", guards: ["key"], hint: null })
        expect(scenarios[0]?.["expected"]).toContain("EXPECTEDTEXT")
        expect(challenges[0]).toMatchObject({ id: "easy", hiddenScenarios: 1 })
        const [answered, open] = opener
        expect(answered).toMatchObject({ id: "q1", answered: true, answer: { correctChoiceId: "c1" } })
        expect(JSON.stringify(answered)).toContain("ANSWERKEY")
        expect(open).toMatchObject({ id: "q2", answered: false, answer: null })
        expectClean(answer)

        const files = parseJsonObject((await ask(premium, "list_files", { id: LESSON })).text)
        const fileList = arrayOfRecords(files["files"])
        expect(files["commit"]).toBe(COMMIT)
        expect(fileList.map((file) => file["path"])).toEqual(["package-lock.json", "src/claim.ts", "src/partner.ts"])
        expect(fileList[0]?.["searchable"]).toBe(false)
        const read = parseJsonObject((await ask(premium, "read_file", { id: LESSON, path: "src/claim.ts" })).text)
        expect(read).toMatchObject({ path: "src/claim.ts", from: 1, truncated: false, nextFrom: null })
        expect(read["text"]).toContain("claims rows with a lease")
        expect((await ask(premium, "read_file", { id: LESSON, path: "hidden/solution.ts" })).text).toBe(
            "MCP_PATH_FORBIDDEN",
        )

        const code = await ask(premium, "search_code", { id: LESSON, query: "idempotency key", mode: "keyword" })
        expect(arrayOfRecords(parseJsonObject(code.text)["hits"]).map((hit) => hit["path"])).toEqual(["src/partner.ts"])
        const text = await ask(premium, "search_lesson", { id: LESSON, query: "ACK", mode: "keyword", locale: "vi" })
        expect(arrayOfRecords(parseJsonObject(text.text)["hits"]).map((hit) => hit["path"])).toContain("section/1")
        expectClean(code)
        expectClean(text)
    })
}

/**
 * The learner's MCP over HTTP (e2e): the real learning-api app and its database. It proves the bearer token proves the learner (an unknown
 * well-formed token is refused, a revoked one too), a free learner reads Essence only, a Premium learner reads every part, the
 * source files and the scenarios, and nothing hidden or still unreleased (an unanswered opener key, a hint before a red run, a
 * hidden test or solution) is in any answer.
 */
describe("the learner MCP (e2e)", () => {
    const world = useTestWorld({ apps: ["identity-api", "learning-api"] })
    const free = createWorldMcpTokenSecret()
    const premium = createWorldMcpTokenSecret()
    const revoked = createWorldMcpTokenSecret()

    beforeAll(async () => {
        await seedMcpCompanionFixture(world.db.primary, {
            lessonId: LESSON,
            commit: COMMIT,
            content: CONTENT,
            freeLearnerId: FREE,
            premiumLearnerId: PREMIUM,
            freeSecret: free,
            premiumSecret: premium,
            revokedSecret: revoked,
        })
    })

    const ask: AskTool = async (token, name, args) => {
        const response = await world.apps["learning-api"]?.api.post<McpRpcEnvelope>(
            "/mcp",
            { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
            { headers: { authorization: `Bearer ${token}`, accept: "application/json, text/event-stream" } },
        )
        const body = response?.body
        return {
            status: response?.status ?? 0,
            isError: body?.result?.isError === true,
            text: body?.result?.content?.[0]?.text ?? "",
        }
    }

    it("refuses a token that is well formed but unknown or revoked, and answers a stored one as its own learner", async () => {
        expect((await ask(createWorldMcpTokenSecret(), "lesson_outline", { id: LESSON })).status).toBe(401)
        expect((await ask(revoked, "lesson_outline", { id: LESSON })).status).toBe(401)
        const outline = await ask(free, "lesson_outline", { id: LESSON })
        expect(outline.status).toBe(200)
        expect(parseJsonObject(outline.text)["isPremium"]).toBe(false)
        expect(parseJsonObject((await ask(premium, "lesson_outline", { id: LESSON })).text)["isPremium"]).toBe(true)
    })

    registerFreeTierCase(ask, free)
    registerPremiumTierCase(ask, premium)
})

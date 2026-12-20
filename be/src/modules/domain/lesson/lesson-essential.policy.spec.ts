import { Test } from "@nestjs/testing"
import { demoRootOf, demoSectionsOf } from "@tests/fixtures/builders/lesson.builder"
import type { LessonRootFile } from "./lesson.contracts"
import type { LessonChallenge, LessonEssential, LessonOpenerQuestion, LessonScenario } from "./lesson-essential.contracts"
import {
    LESSON_CHALLENGE_POINTS,
    LESSON_OPENER_SIZE,
    essentialIssues,
    essentialOf,
    essentialStructureOf,
    findEssentialActivity,
    hiddenFileIssues,
} from "./lesson-essential.policy"
import { LESSON_MESSAGES } from "./messages/lesson.messages"

const POLICY: unique symbol = Symbol("spec.lesson-essential-policy")
const policy = { essentialIssues, essentialOf, essentialStructureOf, findEssentialActivity, hiddenFileIssues }

const build = async (): Promise<typeof policy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    return moduleRef.get(POLICY)
}

const questionOf = (id: string, extra: Partial<LessonOpenerQuestion> = {}): LessonOpenerQuestion => ({
    id,
    prompt: `Prompt ${id}?`,
    choices: ["right", "wrong"],
    correctIndex: 0,
    explanation: `Why ${id}`,
    ...extra,
})

const SCENARIO: LessonScenario = {
    id: "dup",
    title: "Duplicate",
    fault: "send twice",
    command: "npm test",
    expected: "one credit",
    invariant: "one-effect",
    guards: [{ name: "key", env: "GUARD_KEY" }],
}

const CHALLENGE: LessonChallenge = {
    id: "easy",
    level: "easy",
    title: "Easy",
    brief: "Write the key",
    rubric: [
        { id: "r1", criterion: "Keys retries", points: 60, isCritical: true },
        { id: "r2", criterion: "Logs", points: 40 },
    ],
    hidden: [
        { id: "h1", title: "Hidden", command: "npm run hidden", files: [{ path: "test/h1.test.ts", from: "hidden/h1.ts" }] },
    ],
    questions: [questionOf("c1", { writtenRequired: true }), questionOf("c2")],
}

/** A valid four-part root: five opener questions, one scenario, one challenge, all links resolving. */
const rootOf = (extra: Partial<LessonRootFile> = {}): LessonRootFile => ({
    ...demoRootOf("en"),
    opener: Array.from({ length: LESSON_OPENER_SIZE }, (_, index) =>
        questionOf(`q${index + 1}`, index === 0 ? { sectionId: "3-theory", scenarioId: "dup" } : {}),
    ),
    source: { langs: ["typescript"], dir: "app", compose: "app/.docker", project: "outbox" },
    invariants: [{ id: "one-effect", text: "One effect" }],
    architecture: { diagram: "graph TD", components: [{ name: "api", port: "3000", invariants: ["one-effect"] }] },
    codeWalk: [{ id: "w1", title: "Claim", invariant: "one-effect", file: "src/claim.ts", line: 9, snippet: "x" }],
    scenarios: [SCENARIO],
    challenges: [CHALLENGE],
    ...extra,
})

const issuesOf = async (root: LessonRootFile) =>
    (await build()).essentialIssues("en", { root, sections: demoSectionsOf("en") })

describe("essentialOf and hiddenFileIssues", () => {
    it("answers undefined for a lesson written before the four parts", async () => {
        expect((await build()).essentialOf(demoRootOf("en"))).toBeUndefined()
    })

    it("fills the absent four-part fields and attaches the hidden test text from the folder", async () => {
        const { essentialOf: of } = await build()
        const { invariants: _dropped, ...withoutInvariants } = rootOf()
        const essential = of(withoutInvariants, new Map([["hidden/h1.ts", { text: "test('h1')" }]]))

        expect(essential?.invariants).toEqual([])
        expect(essential?.challenges[0]?.hidden?.[0]?.files?.[0]?.content).toBe("test('h1')")
        expect(of(rootOf())?.challenges[0]?.hidden?.[0]?.files?.[0]?.content).toBe("")
    })

    it("keeps a challenge without hidden scenarios as written", async () => {
        const { hidden: _hidden, ...plain } = CHALLENGE
        const withPlain = (await build()).essentialOf({ ...demoRootOf("en"), challenges: [plain] })

        expect(withPlain).toEqual({
            opener: [],
            source: null,
            invariants: [],
            architecture: null,
            codeWalk: [],
            scenarios: [],
            challenges: [plain],
        })
    })

    it("names each hidden test source the folder does not hold", async () => {
        const { hiddenFileIssues: issues } = await build()

        expect(issues(rootOf(), new Map())).toEqual([
            { path: "vi.md", field: "challenges[0].hidden[0].files", message: "hidden/h1.ts is not in the folder" },
        ])
        expect(issues(rootOf(), new Map([["hidden/h1.ts", { text: "x" }]]))).toEqual([])
    })
})

describe("essentialIssues of questions and rubrics", () => {
    it("finds nothing wrong in a lesson without the four parts or in a valid one", async () => {
        expect(await issuesOf(demoRootOf("en"))).toEqual([])
        expect(await issuesOf(rootOf())).toEqual([])
    })

    it("refuses an opener of the wrong size and questions with bad choices or dead links", async () => {
        const fields = (await issuesOf(
            rootOf({
                opener: [
                    questionOf("q1", { choices: ["only"], correctIndex: 3, sectionId: "nope", scenarioId: "ghost" }),
                    questionOf("q1"),
                ],
            }),
        )).map((issue) => `${issue.field}: ${issue.message}`)

        expect(fields).toEqual(
            expect.arrayContaining([
                `opener: holds 2 questions, not ${LESSON_OPENER_SIZE}`,
                "opener[0].choices: needs two choices at least",
                "opener[0].correctIndex: 3 is not a choice",
                "opener[0].sectionId: nope is not a section",
                "opener[0].scenarioId: ghost is not a scenario",
                "opener: question id q1 appears twice",
            ]),
        )
    })

    it("refuses a rubric that does not add up to 100 or holds two critical criteria", async () => {
        const rubric = [
            { id: "r1", criterion: "a", points: 50, isCritical: true },
            { id: "r2", criterion: "b", points: 20, isCritical: true },
        ]
        const messages = (await issuesOf(rootOf({ challenges: [{ ...CHALLENGE, rubric }] }))).map((issue) => issue.message)

        expect(messages).toEqual(
            expect.arrayContaining([
                `adds up to 70, not ${LESSON_CHALLENGE_POINTS}`,
                "holds more than one critical criterion",
            ]),
        )
    })

})

describe("essentialIssues of how scenarios run and what they point at", () => {
    it("refuses ids, guards and paths the learner CLI would refuse", async () => {
        const scenario: LessonScenario = {
            ...SCENARIO,
            id: "Bad_Id",
            concepts: ["ok", "Not OK"],
            cwd: "../escape",
            report: "/abs/report.xml",
            guards: [{ name: "key", env: "lower" }],
        }
        const messages = (await issuesOf(
            rootOf({
                source: { langs: [], dir: "/abs", project: "Bad Project" },
                invariants: [{ id: "one-effect", text: "x" }, { id: "Bad Inv", text: "y" }],
                scenarios: [scenario],
                challenges: [
                    {
                        ...CHALLENGE,
                        hidden: [{ id: "h1", title: "Hidden", command: "x", files: [{ path: "C:\\win", from: "a" }] }],
                    },
                ],
            }),
        )).map((issue) => `${issue.field}: ${issue.message}`)

        expect(messages).toEqual(
            expect.arrayContaining([
                "source.langs: names no language",
                "source: /abs is not a relative path",
                "source.project: is not [a-z0-9-]+",
                "invariants: Bad Inv is not [a-z0-9-]+",
                "scenarios[0].id: Bad_Id is not [a-z0-9-]+",
                "scenarios[0].concepts: Not OK is not [a-z0-9-]+",
                "scenarios[0]: ../escape is not a relative path",
                "scenarios[0]: /abs/report.xml is not a relative path",
                "scenarios[0].guards[0]: needs a [a-z0-9-]+ name and off value and an [A-Z_] env",
                "challenges[0].hidden[0].files: C:\\win is not a relative path",
            ]),
        )
    })

    it("refuses invariant links that do not resolve and every duplicated id or level", async () => {
        const messages = (await issuesOf(
            rootOf({
                architecture: { diagram: "g", components: [{ name: "api", invariants: ["ghost"] }] },
                codeWalk: [
                    { id: "w1", title: "A", invariant: "ghost", file: "a.ts", line: 1, snippet: "x" },
                    { id: "w1", title: "B", invariant: "one-effect", file: "a.ts", line: 2, snippet: "y" },
                ],
                scenarios: [SCENARIO, { ...SCENARIO, invariant: "ghost" }],
                challenges: [CHALLENGE, { ...CHALLENGE, questions: [] }],
            }),
        )).map((issue) => `${issue.field}: ${issue.message}`)

        expect(messages).toEqual(
            expect.arrayContaining([
                "architecture.components[0].invariants: ghost is not an invariant",
                "codeWalk[0].invariant: ghost is not an invariant",
                "scenarios[1].invariant: ghost is not an invariant",
                "challenges: hidden scenario id h1 appears twice",
                "scenarios: scenario id dup appears twice",
                "codeWalk: entry id w1 appears twice",
                "challenges: challenge id easy appears twice",
                "challenges: level easy appears twice",
            ]),
        )
    })
})

describe("essentialStructureOf", () => {
    it("ignores the words and changes with the structure two locales must share", async () => {
        const { essentialStructureOf: of } = await build()
        const root = rootOf()
        const reworded = rootOf({ opener: (root.opener ?? []).map((question) => ({ ...question, prompt: "Other words" })) })
        const restructured = rootOf({ challenges: [{ ...CHALLENGE, level: "hard" }] })

        expect(of(reworded)).toEqual(of(root))
        expect(of(restructured)).not.toEqual(of(root))
        expect(of(root)).toEqual(
            expect.arrayContaining([
                "essential true",
                "opener q1 2 0 3-theory dup",
                "invariant one-effect",
                "component api 3000 one-effect",
                "challenge easy easy 0",
                "rubric easy/r1 60 true",
                "question easy c1 2 0  ",
            ]),
        )
        expect(of(demoRootOf("en"))).toEqual(["essential false", "source null"])
    })
})

describe("findEssentialActivity", () => {
    const essential = (): LessonEssential => ({
        opener: [
            questionOf("q1", {
                choiceExplanations: ["Right because", "Wrong because"],
                insight: { essence: "Once", why: "", interview: "Say once" },
            }),
        ],
        source: null,
        invariants: [],
        architecture: null,
        codeWalk: [],
        scenarios: [],
        challenges: [CHALLENGE],
        reading: { glossary: [], checks: [{ ...questionOf("k1"), chapter: "2" }] },
    })

    it("answers null with no four parts or an unknown id", async () => {
        const { findEssentialActivity: find } = await build()

        expect(find(undefined, "opener.q1")).toBeNull()
        expect(find(essential(), "opener.nope")).toBeNull()
        expect(find(essential(), "check.nope")).toBeNull()
        expect(find(essential(), "challenge.easy.nope")).toBeNull()
        expect(find(essential(), "lesson.q1")).toBeNull()
    })

    it("grades an opener question one pick at a time with the insight on the right option", async () => {
        const found = (await build()).findEssentialActivity(essential(), "opener.q1")

        expect(found).toMatchObject({ phase: "challenge", isPremium: false, part: "1-essential" })
        expect(found?.activity).toMatchObject({ id: "opener.q1", kind: "choice", isDiagnostic: true, feedbackRelease: "picked" })
        expect(found?.activity.options).toEqual([
            { id: "c0", label: "right", explanation: "Right because", isCorrect: true, insight: { essence: "Once", why: "", interview: "Say once" } },
            { id: "c1", label: "wrong", explanation: "Wrong because", isCorrect: false },
        ])
    })

    it("grades a self-check of the reading in the explain phase, not as a diagnostic", async () => {
        const found = (await build()).findEssentialActivity(essential(), "check.k1")

        expect(found).toMatchObject({ phase: "explain", isPremium: true, part: "2-source" })
        expect(found?.activity).toMatchObject({ isDiagnostic: false, feedbackRelease: "picked" })
    })

    it("grades a challenge question after the submit and its written explanation by the AI rubric", async () => {
        const { findEssentialActivity: find } = await build()

        const choice = find(essential(), "challenge.easy.c2")
        expect(choice).toMatchObject({ phase: "apply", isPremium: true, part: "4-apply" })
        expect(choice?.activity).toMatchObject({ isDiagnostic: false, feedbackRelease: "after-submit" })
        expect(choice?.activity.options?.[1]).toEqual({ id: "c1", label: "wrong", explanation: "Why c2", isCorrect: false })

        const written = find(essential(), "challenge.easy.c1.written", "en")
        expect(written).toMatchObject({ phase: "apply", part: "4-apply" })
        expect(written?.activity).toMatchObject({
            id: "challenge.easy.c1.written",
            kind: "explain",
            responseKind: "written-explanation",
            evaluationMethod: "ai-rubric",
            prompt: `Prompt c1?\n\n${LESSON_MESSAGES.en["prompt.writtenExplanation"] ?? ""}`,
            rubric: [{ id: "c1", criterion: "Prompt c1?", expectedEvidence: "right", misconception: "wrong", maxScore: 2 }],
        })
    })
})

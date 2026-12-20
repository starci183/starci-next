import { Test } from "@nestjs/testing"
import { mockEntityManager } from "@starci/jest-preset"
import { PRACTICE_LEARNER, PRACTICE_HIDDEN_MARK, practiceContentOf } from "@tests/fixtures/builders/practice.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { PracticeErrorCode } from "./errors/practice.error"
import { PracticeHintRevealEntity } from "./persistence/entities/practice-hint-reveal.entity"
import { PracticePatternIntroEntity } from "./persistence/entities/practice-pattern-intro.entity"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSolutionRevealEntity } from "./persistence/entities/practice-solution-reveal.entity"
import { PracticeSubmissionEntity } from "./persistence/entities/practice-submission.entity"
import { PracticeReadService } from "./practice-read.service"
import type { PracticeTestSummary } from "./practice.contracts"
import { ARRAYS_TITLE_VI } from "@tests/fixtures/i18n/practice-spec.messages"

const NOW = new Date("2026-11-08T10:00:00.000Z")

interface ProblemFixture {
    readonly slug: string
    readonly patternId: string
    readonly orderIndex: number
    readonly title?: string
    readonly hidden?: boolean
}

const versionEntity = (fixture: ProblemFixture): PracticeProblemVersionEntity =>
    Object.assign(new PracticeProblemVersionEntity(), {
        problemId: fixture.slug,
        version: "v1",
        status: "published",
        patternId: fixture.patternId,
        orderIndex: fixture.orderIndex,
        difficulty: "easy",
        tags: [],
        timeLimitMs: 2000,
        memoryLimitKb: 262144,
        titles: { vi: fixture.title ?? fixture.slug, en: fixture.title ?? fixture.slug },
        content: practiceContentOf(fixture.slug),
        starterCodes: { cpp: "c", java: "j", javascript: "js", python: "p", typescript: "t" },
        examples: [{ input: "1 2", output: "3" }],
        tests: fixture.hidden === true ? [{ input: PRACTICE_HIDDEN_MARK, output: "x" }] : [],
        solutions: {
            cpp: "",
            java: "",
            javascript: "",
            python: fixture.hidden === true ? PRACTICE_HIDDEN_MARK : "",
            typescript: "",
        },
        explanations:
            fixture.hidden === true ? { vi: PRACTICE_HIDDEN_MARK, en: PRACTICE_HIDDEN_MARK } : { vi: "", en: "" },
    })

const submissionEntity = (
    slug: string,
    verdict: string,
    language = "typescript",
    tests: ReadonlyArray<PracticeTestSummary> = [],
    at = NOW,
): PracticeSubmissionEntity =>
    Object.assign(new PracticeSubmissionEntity(), {
        learnerId: PRACTICE_LEARNER,
        problemId: slug,
        kind: "submit",
        verdict,
        language,
        tests,
        createdAt: at,
    })

interface FixtureState {
    readonly versions?: ReadonlyArray<PracticeProblemVersionEntity>
    readonly oneVersion?: PracticeProblemVersionEntity | null
    readonly submissions?: ReadonlyArray<PracticeSubmissionEntity>
    readonly reveals?: ReadonlyArray<PracticeSolutionRevealEntity>
    readonly intros?: ReadonlyArray<PracticePatternIntroEntity>
    readonly hints?: ReadonlyArray<PracticeHintRevealEntity>
}

const build = async (state: FixtureState = {}) => {
    const em = mockEntityManager()
    em.findOne.mockImplementation((entity) => {
        if (entity === PracticeProblemVersionEntity) {
            return Promise.resolve(state.oneVersion !== undefined ? state.oneVersion : (state.versions?.[0] ?? null))
        }
        return Promise.resolve(null)
    })
    em.find.mockImplementation((entity) => {
        if (entity === PracticeProblemVersionEntity) return Promise.resolve([...(state.versions ?? [])])
        if (entity === PracticeSubmissionEntity) return Promise.resolve([...(state.submissions ?? [])])
        if (entity === PracticeSolutionRevealEntity) return Promise.resolve([...(state.reveals ?? [])])
        if (entity === PracticePatternIntroEntity) return Promise.resolve([...(state.intros ?? [])])
        if (entity === PracticeHintRevealEntity) return Promise.resolve([...(state.hints ?? [])])
        return Promise.resolve([])
    })
    const moduleRef = await Test.createTestingModule({
        providers: [PracticeReadService, { provide: CORE_ENTITY_MANAGER, useValue: em }],
    }).compile()
    return { service: moduleRef.get(PracticeReadService), em }
}

const catalogVersions = (): Array<PracticeProblemVersionEntity> => [
    versionEntity({ slug: "s1", patternId: "strings", orderIndex: 0 }),
    versionEntity({ slug: "s2", patternId: "strings", orderIndex: 1 }),
    versionEntity({ slug: "s3", patternId: "strings", orderIndex: 2 }),
    versionEntity({ slug: "s4", patternId: "strings", orderIndex: 3 }),
    versionEntity({ slug: "s5", patternId: "strings", orderIndex: 4 }),
    versionEntity({ slug: "a1", patternId: "arrays", orderIndex: 0 }),
    versionEntity({ slug: "a2", patternId: "arrays", orderIndex: 1 }),
    versionEntity({ slug: "a3", patternId: "arrays", orderIndex: 2 }),
]

const catalogSubs = (): Array<PracticeSubmissionEntity> => [
    submissionEntity("a1", "accepted"),
    submissionEntity("s1", "accepted"),
    submissionEntity("s2", "accepted"),
]

describe("PracticeReadService patterns", () => {
    it("lists the patterns that have problems in catalog order with the counts of the viewer and the intro in the locale", async () => {
        const { service } = await build({
            versions: catalogVersions(),
            submissions: catalogSubs(),
            intros: [
                Object.assign(new PracticePatternIntroEntity(), {
                    patternId: "arrays",
                    locale: "en",
                    intro: "Use arrays when order matters.",
                }),
            ],
        })

        const patterns = await service.patterns({ learnerId: PRACTICE_LEARNER, locale: "en" })

        expect(patterns).toEqual([
            {
                patternId: "arrays",
                title: "Arrays",
                problemCount: 3,
                acceptedCount: 1,
                intro: "Use arrays when order matters.",
            },
            { patternId: "strings", title: "Strings", problemCount: 5, acceptedCount: 2, intro: "" },
        ])
    })

    it("titles the patterns in the asked locale", async () => {
        const { service } = await build({ versions: catalogVersions(), submissions: catalogSubs() })

        const patterns = await service.patterns({ learnerId: PRACTICE_LEARNER, locale: "vi" })

        expect(patterns[0]?.title).toBe(ARRAYS_TITLE_VI)
    })

    it("answers no pattern when nothing was imported", async () => {
        const { service } = await build()

        await expect(service.patterns({ learnerId: PRACTICE_LEARNER, locale: "en" })).resolves.toEqual([])
    })
})

describe("PracticeReadService problems", () => {
    it("lists the problems of a pattern with the standing and the solution flags of the viewer", async () => {
        const { service } = await build({
            versions: [
                versionEntity({ slug: "a", patternId: "arrays", orderIndex: 0 }),
                versionEntity({ slug: "b", patternId: "arrays", orderIndex: 1 }),
                versionEntity({ slug: "c", patternId: "arrays", orderIndex: 2 }),
            ],
            submissions: [submissionEntity("a", "accepted"), submissionEntity("b", "wrong-answer")],
            reveals: [Object.assign(new PracticeSolutionRevealEntity(), { problemId: "b", revealedAt: NOW })],
        })

        const problems = await service.problems({ learnerId: PRACTICE_LEARNER, patternId: "arrays", locale: "en" })

        expect(
            problems.map((problem) => [
                problem.slug,
                problem.status,
                problem.solutionRevealed,
                problem.solutionViewedBeforeAccepted,
            ]),
        ).toEqual([
            ["a", "accepted", false, false],
            ["b", "attempted", true, true],
            ["c", "unsolved", false, false],
        ])
    })

    it("refuses an id that is not a pattern without asking the database", async () => {
        const { service, em } = await build()

        await expect(
            service.problems({ learnerId: PRACTICE_LEARNER, patternId: "nope", locale: "en" }),
        ).rejects.toMatchObject({
            code: PracticeErrorCode.PatternNotFound,
        })

        expect(em.find).not.toHaveBeenCalled()
    })

    it("refuses a pattern that has no problem yet", async () => {
        const { service } = await build({ versions: [] })

        await expect(
            service.problems({ learnerId: PRACTICE_LEARNER, patternId: "arrays", locale: "en" }),
        ).rejects.toMatchObject({
            code: PracticeErrorCode.PatternNotFound,
        })
    })
})

describe("PracticeReadService problem", () => {
    it("opens a problem with its starter codes, examples, standing and the hint steps revealed", async () => {
        const { service } = await build({
            versions: [versionEntity({ slug: "sum-two", patternId: "arrays", orderIndex: 0 })],
            submissions: [submissionEntity("sum-two", "wrong-answer")],
            hints: [Object.assign(new PracticeHintRevealEntity(), { step: 1 })],
        })

        const view = await service.problem({ learnerId: PRACTICE_LEARNER, slug: "sum-two", locale: "en" })

        expect(view).toMatchObject({
            slug: "sum-two",
            status: "attempted",
            hintsTotal: 3,
            solutionRevealed: false,
            solutionViewedBeforeAccepted: false,
        })
        expect(view.starterCodes).toHaveLength(5)
        expect(view.examples).toEqual([{ input: "1 2", output: "3" }])
        expect(view.hintsRevealed.map((hint) => hint.step)).toEqual([1])
    })

    it("opens a problem at any place of its pattern the same way and flags a solution seen before Accepted", async () => {
        const { service } = await build({
            versions: [versionEntity({ slug: "sum-two", patternId: "arrays", orderIndex: 7 })],
            submissions: [submissionEntity("sum-two", "wrong-answer")],
            reveals: [Object.assign(new PracticeSolutionRevealEntity(), { problemId: "sum-two", revealedAt: NOW })],
        })

        const view = await service.problem({ learnerId: PRACTICE_LEARNER, slug: "sum-two", locale: "vi" })

        expect(view).toMatchObject({ solutionRevealed: true, solutionViewedBeforeAccepted: true })
        expect(view.starterCodes).toHaveLength(5)
        expect(view.statementMarkdown).toBe("vi statement sum-two")
    })

    it("answers an unsolved problem with no standing row and never leaks a hidden test or a solution", async () => {
        const { service } = await build({
            versions: [versionEntity({ slug: "sum-two", patternId: "arrays", orderIndex: 1, hidden: true })],
        })

        const view = await service.problem({ learnerId: PRACTICE_LEARNER, slug: "sum-two", locale: "en" })

        expect(view).toMatchObject({ status: "unsolved", solutionRevealed: false })
        expect(JSON.stringify(view)).not.toContain(PRACTICE_HIDDEN_MARK)
    })

    it("refuses an unknown problem", async () => {
        const { service } = await build({ oneVersion: null })

        await expect(
            service.problem({ learnerId: PRACTICE_LEARNER, slug: "nope", locale: "en" }),
        ).rejects.toMatchObject({
            code: PracticeErrorCode.ProblemNotFound,
        })
    })
})

describe("PracticeReadService next", () => {
    it("answers the first problem not accepted in the catalog order and the problem in progress", async () => {
        const { service } = await build({
            versions: [
                versionEntity({ slug: "one-sum", patternId: "arrays", orderIndex: 0, title: "One Sum" }),
                versionEntity({ slug: "two-sum", patternId: "arrays", orderIndex: 1, title: "Two Sum" }),
                versionEntity({ slug: "three-sum", patternId: "twoPointers", orderIndex: 0, title: "Three Sum" }),
            ],
            submissions: [
                submissionEntity("one-sum", "accepted"),
                submissionEntity("three-sum", "wrong-answer", "typescript", [
                    { index: 0, passed: true, status: "Accepted", timeMs: 1, memoryKb: 1, example: null },
                    { index: 1, passed: false, status: "Wrong Answer", timeMs: 1, memoryKb: 1, example: null },
                ]),
            ],
        })

        const view = await service.next({ learnerId: PRACTICE_LEARNER, patternId: null, locale: "en" })

        expect(view).toEqual({
            next: {
                slug: "two-sum",
                title: "Two Sum",
                patternId: "arrays",
                patternTitle: "Arrays",
                position: 2,
                patternProblemCount: 2,
            },
            resume: {
                slug: "three-sum",
                title: "Three Sum",
                patternId: "twoPointers",
                patternTitle: "Two pointers",
                attempts: 1,
                lastVerdict: "wrong-answer",
                failedTestIndex: 1,
            },
        })
    })

    it("answers nothing next once everything is accepted and nothing to resume", async () => {
        const { service } = await build({ versions: [], submissions: [] })

        await expect(service.next({ learnerId: PRACTICE_LEARNER, patternId: null, locale: "vi" })).resolves.toEqual({
            next: null,
            resume: null,
        })
    })
})

describe("PracticeReadService next of one pattern", () => {
    it("restricts both to one pattern and names no failed test when every kept test passed", async () => {
        const { service } = await build({
            versions: [versionEntity({ slug: "two-sum", patternId: "arrays", orderIndex: 0, title: "Two Sum" })],
            submissions: [submissionEntity("two-sum", "time-limit-exceeded", "typescript", [])],
        })

        const view = await service.next({ learnerId: PRACTICE_LEARNER, patternId: "arrays", locale: "en" })

        expect(view.resume).toMatchObject({ lastVerdict: "time-limit-exceeded", failedTestIndex: null })
    })

    it("refuses an id that is not a pattern without asking the database", async () => {
        const { service, em } = await build()

        await expect(
            service.next({ learnerId: PRACTICE_LEARNER, patternId: "nope", locale: "en" }),
        ).rejects.toMatchObject({ code: PracticeErrorCode.PatternNotFound })

        expect(em.find).not.toHaveBeenCalled()
    })
})

describe("PracticeReadService readiness", () => {
    it("counts the accepted problems per pattern in catalog order for hiring readiness", async () => {
        const { service } = await build({ versions: catalogVersions(), submissions: catalogSubs() })

        await expect(service.readiness({ learnerId: PRACTICE_LEARNER, locale: "en" })).resolves.toEqual([
            { patternId: "arrays", title: "Arrays", problemCount: 3, acceptedCount: 1 },
            { patternId: "strings", title: "Strings", problemCount: 5, acceptedCount: 2 },
        ])
    })
})

describe("PracticeReadService completion", () => {
    it("counts what the learner accepted and viewed in a pattern and names the language most were solved in", async () => {
        const { service } = await build({
            versions: [
                versionEntity({ slug: "a1", patternId: "arrays", orderIndex: 0 }),
                versionEntity({ slug: "a2", patternId: "arrays", orderIndex: 1 }),
                versionEntity({ slug: "a3", patternId: "arrays", orderIndex: 2 }),
            ],
            submissions: [
                submissionEntity("a1", "accepted", "typescript"),
                submissionEntity("a2", "accepted", "typescript"),
                submissionEntity("a3", "accepted", "typescript"),
            ],
            reveals: [Object.assign(new PracticeSolutionRevealEntity(), { problemId: "a1", revealedAt: NOW })],
        })

        await expect(
            service.completion({ learnerId: PRACTICE_LEARNER, patternId: "arrays", locale: "en" }),
        ).resolves.toEqual({
            patternId: "arrays",
            title: "Arrays",
            problemCount: 3,
            acceptedCount: 3,
            viewedCount: 1,
            language: "TypeScript",
        })
    })

    it("names no language when nothing was accepted", async () => {
        const { service } = await build({
            versions: [versionEntity({ slug: "a1", patternId: "arrays", orderIndex: 0 })],
            submissions: [],
        })

        await expect(
            service.completion({ learnerId: PRACTICE_LEARNER, patternId: "arrays", locale: "vi" }),
        ).resolves.toMatchObject({ acceptedCount: 0, language: null })
    })

    it("refuses a pattern that has no live problem", async () => {
        const { service } = await build({ versions: [] })

        await expect(
            service.completion({ learnerId: PRACTICE_LEARNER, patternId: "nope", locale: "en" }),
        ).rejects.toMatchObject({ code: PracticeErrorCode.PatternNotFound })
    })
})

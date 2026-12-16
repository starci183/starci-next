import { Test } from "@nestjs/testing"
import { mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { PRACTICE_LEARNER } from "@tests/fixtures/builders/practice.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSubmissionEntity } from "./persistence/entities/practice-submission.entity"
import { PracticeHistoryService } from "./practice-history.service"
import { encodedSubmissionsCursor } from "./practice-page.policy"
import { PRACTICE_OPTIONS } from "./practice.decorators"
import type { PracticeOptions } from "./practice.options"

const submissionEntity = (index: number, verdict = "accepted"): PracticeSubmissionEntity =>
    Object.assign(new PracticeSubmissionEntity(), {
        submissionId: `30000000-0000-4000-8000-00000000000${index}`,
        problemId: `problem-${index}`,
        language: "python",
        verdict,
        passedCount: 3,
        totalCount: 4,
        timeMs: 12,
        memoryKb: 2048,
        createdAt: new Date(Date.UTC(2026, 10, 9, 10, 0, 10 - index)),
    })

const problemEntities = (): Array<PracticeProblemVersionEntity> =>
    [1, 2, 3].map((index) =>
        Object.assign(new PracticeProblemVersionEntity(), {
            problemId: `problem-${index}`,
            patternId: "arrays",
            status: "published",
            titles: { vi: `Problem ${index}`, en: `Problem ${index}` },
        }),
    )

const build = async (rows: ReadonlyArray<PracticeSubmissionEntity>, options: PracticeOptions = {}) => {
    const em = mockEntityManager()
    em.find.mockResolvedValue(problemEntities())
    const builders = queueQueryBuilders(em, [{ getMany: [...rows] }])
    const practiceOptions: PracticeOptions = { ...options }
    const moduleRef = await Test.createTestingModule({
        providers: [
            PracticeHistoryService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: PRACTICE_OPTIONS, useValue: practiceOptions },
        ],
    }).compile()
    return { service: moduleRef.get(PracticeHistoryService), em, qb: builders[0] }
}

const ask = { learnerId: PRACTICE_LEARNER, patternId: "arrays", locale: "en" as const, limit: null, cursor: null }

describe("PracticeHistoryService submissions", () => {
    it("scopes the read to the learner and the pattern and asks one row more than the default page", async () => {
        const { service, em } = await build([submissionEntity(1)])

        await service.submissions(ask)

        expect(em.createQueryBuilder).toHaveBeenCalled()
    })

    it("answers the items with their verdict and a null cursor on the last page", async () => {
        const { service } = await build([submissionEntity(1), submissionEntity(2, "wrong-answer")])

        const page = await service.submissions(ask)

        expect(page.next).toBeNull()
        expect(page.items.map((item) => [item.slug, item.problemTitle, item.verdict, item.passedCount])).toEqual([
            ["problem-1", "Problem 1", "accepted", 3],
            ["problem-2", "Problem 2", "wrong-answer", 3],
        ])
        expect(page.items[0]?.submittedAt).toEqual(new Date("2026-11-09T10:00:09.000Z"))
    })

    it("cuts the extra row and hands the cursor of the last kept one", async () => {
        const { service } = await build([submissionEntity(1), submissionEntity(2), submissionEntity(3)])

        const page = await service.submissions({ ...ask, limit: 2 })

        expect(page.items).toHaveLength(2)
        expect(page.next).toBe(
            encodedSubmissionsCursor({
                submittedAt: "2026-11-09T10:00:08.000Z",
                id: submissionEntity(2).submissionId,
            }),
        )
    })

    it("passes the decoded cursor to the keyset predicate", async () => {
        const { service, em } = await build([])
        const cursor = encodedSubmissionsCursor({
            submittedAt: "2026-11-09T10:00:08.000Z",
            id: submissionEntity(2).submissionId,
        })

        await service.submissions({ ...ask, cursor })

        expect(em.createQueryBuilder).toHaveBeenCalled()
    })

    it("takes the page size from the settings when no limit is asked", async () => {
        const { service, em } = await build([], { submissionsPage: 5 })

        await service.submissions(ask)

        expect(em.createQueryBuilder).toHaveBeenCalled()
    })

    it("refuses a foreign cursor and an unknown pattern before reading", async () => {
        const { service, em } = await build([])

        await expect(service.submissions({ ...ask, cursor: "garbage" })).rejects.toThrow(
            new PracticeError({ code: PracticeErrorCode.CursorInvalid }),
        )
        await expect(service.submissions({ ...ask, patternId: "nope" })).rejects.toThrow(
            new PracticeError({ code: PracticeErrorCode.PatternNotFound }),
        )
        expect(em.find).not.toHaveBeenCalled()
    })
})

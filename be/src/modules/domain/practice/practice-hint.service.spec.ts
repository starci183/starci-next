import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import type { FakeTransaction } from "@starci/jest-preset"
import { PRACTICE_LEARNER, practiceContentOf } from "@tests/fixtures/builders/practice.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticeHintRevealEntity } from "./persistence/entities/practice-hint-reveal.entity"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeHintService } from "./practice-hint.service"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'

const problemEntity = (order: number): PracticeProblemVersionEntity =>
    Object.assign(new PracticeProblemVersionEntity(), {
        problemId: "sum-two",
        version: "v1",
        status: "published",
        patternId: "arrays",
        orderIndex: order,
        difficulty: "easy",
        tags: [],
        timeLimitMs: 2000,
        memoryLimitKb: 262144,
        content: practiceContentOf("sum-two"),
        starterCodes: { cpp: "", java: "", javascript: "", python: "", typescript: "" },
        examples: [],
    })

const build = async (problem: PracticeProblemVersionEntity | null, highest: number | null) => {
    const reveals =
        highest === null
            ? []
            : Array.from({ length: highest }, (_, index) =>
                  Object.assign(new PracticeHintRevealEntity(), { step: index + 1 }),
              )
    const em = mockEntityManager({
        findOne: [PracticeProblemVersionEntity, problem],
        find: [PracticeHintRevealEntity, reveals],
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    queueQueryBuilders(em, [{ execute: { affected: 1 } }])
    const tx: FakeTransaction = fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            PracticeHintService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(PracticeHintService), em, tx }
}

describe("PracticeHintService reveal", () => {
    it("opens step 1 for a learner who can open the problem and answers the teacher's text in the locale", async () => {
        const { service, em, tx } = await build(problemEntity(0), null)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "sum-two", step: 1, locale: "vi" }),
        ).resolves.toEqual({
            step: 1,
            title: "vi title 1",
            markdown: "vi hint 1",
        })

        expect(em.query).toHaveBeenCalledWith(HASH_SQL, [PRACTICE_LEARNER, 0])
        expect(em.query).toHaveBeenCalledWith(LOCK_SQL, ["42"])
        expect(em.createQueryBuilder).toHaveBeenCalled()
        expect(tx.commits).toBe(1)
    })

    it("opens the next step after the highest one opened", async () => {
        const { service, em } = await build(problemEntity(0), 2)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "sum-two", step: 3, locale: "en" }),
        ).resolves.toMatchObject({ step: 3 })

        expect(em.createQueryBuilder).toHaveBeenCalled()
    })

    it("answers an open step again without skipping ahead", async () => {
        const { service } = await build(problemEntity(0), 3)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "sum-two", step: 2, locale: "en" }),
        ).resolves.toMatchObject({ step: 2 })
    })

    it("refuses a step that skips one and writes nothing", async () => {
        const { service, em, tx } = await build(problemEntity(0), 1)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "sum-two", step: 3, locale: "en" }),
        ).rejects.toMatchObject({
            code: PracticeErrorCode.HintOutOfOrder,
        })

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(tx.rollbacks).toBe(1)
    })
})

describe("PracticeHintService reveal refusals", () => {
    it("refuses step 2 before step 1 was ever opened", async () => {
        const { service } = await build(problemEntity(0), null)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "sum-two", step: 2, locale: "en" }),
        ).rejects.toBeInstanceOf(PracticeError)
    })

    it("refuses a step the ladder does not have", async () => {
        const { service } = await build(problemEntity(0), 3)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "sum-two", step: 4, locale: "en" }),
        ).rejects.toMatchObject({
            code: PracticeErrorCode.HintOutOfOrder,
        })
    })

    it("refuses an unknown problem", async () => {
        const { service } = await build(null, null)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "nope", step: 1, locale: "en" }),
        ).rejects.toMatchObject({
            code: PracticeErrorCode.ProblemNotFound,
        })
    })

    it("opens the ladder of any problem of a pattern, whatever its place in the pattern", async () => {
        const { service } = await build(problemEntity(7), null)

        await expect(
            service.reveal({ learnerId: PRACTICE_LEARNER, slug: "sum-two", step: 1, locale: "en" }),
        ).resolves.toMatchObject({ step: 1 })
    })
})

import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { PRACTICE_LEARNER, PRACTICE_HIDDEN_MARK } from "@tests/fixtures/builders/practice.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { PracticeErrorCode } from "./errors/practice.error"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSolutionRevealEntity } from "./persistence/entities/practice-solution-reveal.entity"
import { PracticeSolutionService } from "./practice-solution.service"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const FIRST = new Date("2026-11-07T09:00:00.000Z")

const solutionEntity = (): PracticeProblemVersionEntity =>
    Object.assign(new PracticeProblemVersionEntity(), {
        problemId: "sum-two",
        status: "published",
        solutions: {
            cpp: "int main() {}",
            java: "class A {}",
            javascript: "const a = 1",
            python: `print(${PRACTICE_HIDDEN_MARK})`,
            typescript: "const a = 1",
        },
        explanations: { vi: "vi explanation", en: "en explanation" },
    })

const build = async (problem: PracticeProblemVersionEntity | null, revealedAt: Date | null, earlierAccepted = 0) => {
    const em = mockEntityManager()
    em.findOne.mockImplementation((entity) => {
        if (entity === PracticeProblemVersionEntity) return Promise.resolve(problem)
        if (entity === PracticeSolutionRevealEntity)
            return Promise.resolve(
                revealedAt === null ? null : Object.assign(new PracticeSolutionRevealEntity(), { revealedAt }),
            )
        return Promise.resolve(null)
    })
    em.count.mockResolvedValue(earlierAccepted)
    queueQueryBuilders(em, [{ execute: { affected: 1 } }])
    const moduleRef = await Test.createTestingModule({
        providers: [
            PracticeSolutionService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(PracticeSolutionService), em }
}

const ask = { learnerId: PRACTICE_LEARNER, slug: "sum-two", locale: "en" as const }

describe("PracticeSolutionService reveal", () => {
    it("records the reveal once and answers the solution in the locale, which no longer counts when it came before Accepted", async () => {
        const { service, em } = await build(solutionEntity(), NOW, 0)

        const view = await service.reveal(ask)

        expect(view).toMatchObject({ slug: "sum-two", revealedAt: NOW, countedForExperience: false })
        expect(view.solution.startsWith("en explanation")).toBe(true)
        expect(view.solution).toContain(PRACTICE_HIDDEN_MARK)
        expect(em.createQueryBuilder).toHaveBeenCalled()
    })

    it("keeps the first instant when the learner reveals again, and still counts a problem revealed after Accepted", async () => {
        const { service } = await build(solutionEntity(), FIRST, 1)

        await expect(service.reveal({ ...ask, locale: "vi" })).resolves.toMatchObject({
            revealedAt: FIRST,
            countedForExperience: true,
        })
    })

    it("refuses an unknown problem and records nothing", async () => {
        const { service, em } = await build(null, null)

        await expect(service.reveal(ask)).rejects.toMatchObject({ code: PracticeErrorCode.ProblemNotFound })

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
    })

    it("refuses a reveal the store cannot read back", async () => {
        const { service } = await build(solutionEntity(), null)

        await expect(service.reveal(ask)).rejects.toMatchObject({ code: PracticeErrorCode.NotSaved })
    })
})

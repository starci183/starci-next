import { Test } from "@nestjs/testing"
import { builder, mock, mockEntityManager } from "@starci/jest-preset"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { CAREER_ITEM, CAREER_LEARNER } from "@tests/fixtures/builders/career.builder"
import { CAREER_PREMIUM, type CareerPremiumSource } from "./career-premium.port"
import type { ProduceExperienceParams } from "./career.contracts"
import { EssentialsExperienceService } from "./essentials-experience.service"
import { EssentialsRegradeService } from "./essentials-regrade.service"
import { ESSENTIALS_ATTEMPTS, type EssentialsAttemptSource } from "./essentials-sources.port"
import { EXPERIENCE_PRODUCER, type ExperienceProducer } from "./experience-producer.port"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"

/** The slots an item got while no lesson could be read: the lesson id stands where the title belongs. */
const BLIND_SLOTS = { concept: "outbox", project: "Shop", language: "go", lesson: "outbox" }

const REGRADED: ProduceExperienceParams = {
    learnerId: CAREER_LEARNER,
    itemType: "essentials.concept-proved",
    subject: "outbox@p-1",
    projectId: "p-1",
    evidence: [],
    slotValues: { vi: { ...BLIND_SLOTS, concept: "Outbox vi" }, en: { ...BLIND_SLOTS, concept: "Outbox" } },
    grade: { result: "pass", criteria: [{ criterion: "Guards", level: 2, evidenceQuote: "proved level 2/2" }] },
}

const itemOf = builder<CareerExperienceItemEntity>(
    Object.assign(new CareerExperienceItemEntity(), {
        itemId: CAREER_ITEM,
        learnerId: CAREER_LEARNER,
        itemType: "essentials.concept-proved",
        subject: "outbox@p-1",
        projectId: "p-1",
        slotValues: { vi: BLIND_SLOTS, en: BLIND_SLOTS },
        grade: { result: "fail", criteria: [] },
        state: "practising",
    }),
)

/** Builds the service over the given practising items. */
const build = async (
    stored: ReadonlyArray<CareerExperienceItemEntity>,
    world = { premium: true, ready: true },
) => {
    const em = mockEntityManager({ find: [CareerExperienceItemEntity, [...stored]] })
    const producer = mock<ExperienceProducer>()
    const essentials = mock<EssentialsExperienceService>()
    essentials.isReady.mockResolvedValue(world.ready)
    essentials.preview.mockResolvedValue(REGRADED)
    const entitlement = mock<CareerPremiumSource>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(world.premium)
    const proofs = mock<EssentialsAttemptSource>()
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            EssentialsRegradeService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: LOGGER, useValue: logger },
            { provide: CAREER_PREMIUM, useValue: entitlement },
            { provide: EXPERIENCE_PRODUCER, useValue: producer },
            { provide: ESSENTIALS_ATTEMPTS, useValue: proofs },
            { provide: EssentialsExperienceService, useValue: essentials },
        ],
    }).compile()
    return { service: moduleRef.get(EssentialsRegradeService), producer, essentials, logger, proofs }
}

const PARAMS = { learnerId: CAREER_LEARNER, lessonId: "outbox" }

describe("EssentialsRegradeService regradeLesson", () => {
    it("grades the items about the lesson again with the project they were made for", async () => {
        const { service, producer, essentials } = await build([itemOf(), itemOf({ subject: "other@p-1" })])

        await expect(service.regradeLesson(PARAMS)).resolves.toBe(1)

        expect(essentials.preview).toHaveBeenCalledWith({
            ...PARAMS,
            project: { projectId: "p-1", title: "Shop", language: "go" },
        })
        expect(producer.produce).toHaveBeenCalledTimes(1)
        expect(producer.produce).toHaveBeenCalledWith(REGRADED)
    })

    it("gives a learner without Premium no line", async () => {
        const { service, producer } = await build([itemOf()], { premium: false, ready: true })

        await expect(service.regradeLesson(PARAMS)).resolves.toBe(0)
        expect(producer.produce).not.toHaveBeenCalled()
    })

    it("keeps the grade and says so while the lesson cannot be read", async () => {
        const { service, producer, logger } = await build([itemOf()], { premium: true, ready: false })

        await expect(service.regradeLesson(PARAMS)).resolves.toBe(0)
        expect(producer.produce).not.toHaveBeenCalled()
        expect(logger.warn).toHaveBeenCalledTimes(1)
    })
})

describe("EssentialsRegradeService takeProof", () => {
    it("stores the proof before it grades the items about the lesson again", async () => {
        const { service, producer, proofs } = await build([itemOf()])
        const fact = { ...PARAMS, outcomes: [{ id: "o1", proved: 2 }], sourceEventId: CAREER_ITEM }

        await expect(service.takeProof(fact)).resolves.toBe(1)

        expect(proofs.recomputeProgress).toHaveBeenCalledWith(fact)
        expect(proofs.recomputeProgress.mock.invocationCallOrder[0]).toBeLessThan(
            producer.produce.mock.invocationCallOrder[0] ?? 0,
        )
    })
})

describe("EssentialsRegradeService regradeAll", () => {
    it("writes nothing for an item whose grade would not change, so it may run twice", async () => {
        const same = itemOf({ slotValues: REGRADED.slotValues, grade: REGRADED.grade })
        const { service, producer, logger } = await build([same])

        await expect(service.regradeAll()).resolves.toBe(0)
        expect(logger.info).toHaveBeenCalledWith("career.essentials_regraded", { changed: 0 })
        expect(producer.produce).not.toHaveBeenCalled()
    })
})

import { Test } from "@nestjs/testing"
import { builder, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import {
    CAREER_ITEM,
    CAREER_LEARNER,
    CAREER_NOW,
    CAREER_REVIEWER,
    ESSENTIALS_DRAFT,
    ESSENTIALS_EVIDENCE,
    ESSENTIALS_SLOTS,
} from "@tests/fixtures/builders/career.builder"
import { ExperienceAnnouncementService } from "./experience-announcement.service"
import { itemRowOf } from "./persistence/career.rows"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"

const NOW = new Date(CAREER_NOW)

const signed = builder<CareerExperienceItemEntity>({
    id: "row-1",
    itemId: CAREER_ITEM,
    verificationCode: "AAAA-BBBB-CCCC",
    learnerId: CAREER_LEARNER,
    itemType: "essentials.concept-proved",
    part: "essentials",
    subject: "request-lifecycle@p-1",
    projectId: "p-1",
    evidence: [...ESSENTIALS_EVIDENCE],
    evidenceRevision: 1,
    slotValues: ESSENTIALS_SLOTS,
    grade: { result: "pass", criteria: [] },
    draftLine: ESSENTIALS_DRAFT,
    line: ESSENTIALS_DRAFT,
    state: "verified",
    assigneeId: CAREER_REVIEWER,
    teacherOnly: false,
    submittedAt: NOW,
    dueAt: null,
    signerId: CAREER_REVIEWER,
    signerRole: "REVIEWER",
    signedAt: NOW,
    revokedAt: null,
    returnNote: null,
    returnCount: 0,
    returnedLine: null,
    returnedEvidenceRevision: null,
    shownPublicly: true,
    revision: 4,
    createdAt: NOW,
    updatedAt: NOW,
})

const build = async (items: ReadonlyArray<CareerExperienceItemEntity> = []) => {
    const em = mockEntityManager({ find: [CareerExperienceItemEntity, [...items]] })
    fakeTransaction(em)
    const bus = mock<MessageBus>()
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            ExperienceAnnouncementService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: BUS, useValue: bus },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(ExperienceAnnouncementService), em, bus, logger }
}

/** The payload of the one event the bus was given. */
const payloadOf = ({ bus }: Awaited<ReturnType<typeof build>>): unknown => bus.publish.mock.calls[0]?.[0].payload

/** A world in which an item was announced. */
const announcing = async (item: CareerExperienceItemEntity = signed()) => {
    const world = await build()
    const announced = await world.service.announce(world.em, itemRowOf(item))
    return { world, announced }
}

describe("ExperienceAnnouncementService announce", () => {
    it("announces a verified item its learner shows with its line, and neither the signer nor any reference", async () => {
        const { world, announced } = await announcing()

        expect(announced).toBe(true)

        expect(payloadOf(world)).toEqual({
            itemId: CAREER_ITEM,
            learnerId: CAREER_LEARNER,
            revision: 4,
            state: "verified",
            publicLine: {
                line: ESSENTIALS_DRAFT,
                part: "essentials",
                verificationCode: "AAAA-BBBB-CCCC",
                signedAt: CAREER_NOW,
                signerRole: "REVIEWER",
                subject: { vi: "Request lifecycle VI", en: "Request lifecycle" },
                evidence: [{ kind: "proved-lesson", count: null }],
            },
        })
        expect(JSON.stringify(payloadOf(world))).not.toContain(CAREER_REVIEWER)
    })

    it("announces a verified item its learner hides without any text", async () => {
        const { world } = await announcing(signed({ shownPublicly: false }))

        expect(payloadOf(world)).toMatchObject({ state: "verified", publicLine: null })
    })

    it("announces a revoked item without any text, even if the row still says shown", async () => {
        const { world } = await announcing(signed({ state: "revoked", shownPublicly: true }))

        expect(payloadOf(world)).toMatchObject({ state: "revoked", publicLine: null })
    })

    it.each(["practising", "ai-graded", "pending-review", "returned"] as const)(
        "announces nothing for an item that is %s",
        async (state) => {
            const { world, announced } = await announcing(signed({ state }))

            expect(announced).toBe(false)
            expect(world.bus.publish).not.toHaveBeenCalled()
        },
    )
})

describe("ExperienceAnnouncementService announceAll", () => {
    it("announces every signed item and answers how many", async () => {
        const other = "30000000-0000-4000-8000-0000000000c9"
        const { service, bus, logger } = await build([signed(), signed({ itemId: other, state: "revoked" })])

        await expect(service.announceAll()).resolves.toBe(2)
        expect(logger.info).toHaveBeenCalledWith("career.experience_announced", { items: 2 })

        expect(bus.publish).toHaveBeenCalledTimes(2)
    })
})

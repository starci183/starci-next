import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import {
    CAREER_ITEM,
    CAREER_LEARNER,
    CAREER_NOW,
    CAREER_TEACHER,
    ESSENTIALS_DRAFT,
} from "@tests/fixtures/builders/career.builder"
import { CAREER_OPTIONS } from "./career.decorators"
import type { ExperienceState, Signer } from "./career.contracts"
import { CareerErrorCode } from "./errors/career.error"
import { ExperienceReadService } from "./experience-read.service"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewDecisionEntity } from "./persistence/entities/career-review-decision.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"

const NOW = new Date(CAREER_NOW)
const TEACHER: Signer = { subject: CAREER_TEACHER, roles: ["TEACHER"] }

const itemEntity = (state: ExperienceState = "verified", shownPublicly = true): CareerExperienceItemEntity =>
    Object.assign(new CareerExperienceItemEntity(), {
        id: "row-1",
        itemId: CAREER_ITEM,
        verificationCode: "AAAA-BBBB-CCCC",
        learnerId: CAREER_LEARNER,
        itemType: "essentials.concept-proved",
        part: "essentials",
        subject: "request-lifecycle@p-1",
        projectId: "p-1",
        evidence: [{ kind: "lesson-proved", ref: "request-lifecycle", proofForm: "proved-lesson", at: CAREER_NOW }],
        evidenceRevision: 1,
        slotValues: {
            vi: { concept: "Lifecycle", project: "Shop", language: "typescript", lesson: "request-lifecycle" },
            en: { concept: "Lifecycle", project: "Shop", language: "typescript", lesson: "request-lifecycle" },
        },
        grade: { result: "pass", criteria: [] },
        draftLine: ESSENTIALS_DRAFT,
        line: ESSENTIALS_DRAFT,
        state,
        assigneeId: null,
        teacherOnly: false,
        submittedAt: NOW,
        dueAt: NOW,
        signerId: CAREER_TEACHER,
        signerRole: "TEACHER",
        signedAt: NOW,
        revokedAt: null,
        returnNote: null,
        returnCount: 0,
        returnedLine: null,
        returnedEvidenceRevision: null,
        shownPublicly,
        revision: 1,
        createdAt: NOW,
        updatedAt: NOW,
    })

const build = async (items: ReadonlyArray<CareerExperienceItemEntity> = [itemEntity()]) => {
    const em = mockEntityManager({
        find: [
            [CareerExperienceItemEntity, items],
            [CareerReviewDecisionEntity, []],
        ],
        findOne: [
            [CareerExperienceItemEntity, items[0] ?? null],
            [CareerReviewerEntity, null],
        ],
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ExperienceReadService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(CAREER_NOW) },
            { provide: CAREER_OPTIONS, useValue: {} },
        ],
    }).compile()
    return { service: moduleRef.get(ExperienceReadService), em }
}

describe("ExperienceReadService", () => {
    it("reads learner items, verified items, public lines, and verification codes", async () => {
        const { service } = await build([itemEntity("verified", true)])

        const mine = await service.mine({ learnerId: CAREER_LEARNER, state: null })
        const verified = await service.verifiedItems(CAREER_LEARNER)
        const lines = await service.publicLines(CAREER_LEARNER, "en")
        const check = await service.verify("aaaa-bbbb-cccc")

        expect(mine.items).toHaveLength(1)
        expect(verified).toHaveLength(1)
        expect(lines).toHaveLength(1)
        expect(check.code).toBe("AAAA-BBBB-CCCC")
    })

    it("reads the teacher review queue and individual item with history", async () => {
        const { service } = await build([itemEntity("pending-review", false)])

        const queue = await service.queue(TEACHER, "pending")
        const detail = await service.item(TEACHER, CAREER_ITEM)

        expect(queue.counts.pending).toBe(1)
        expect(detail.item.itemId).toBe(CAREER_ITEM)
    })

    it("refuses unknown verification codes with ItemNotFound", async () => {
        const { service } = await build([])

        await expect(service.verify("NOPE")).rejects.toMatchObject({ code: CareerErrorCode.ItemNotFound })
    })
})

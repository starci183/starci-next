import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import {
    CAREER_ITEM,
    CAREER_LEARNER,
    CAREER_NOW,
    CAREER_REVIEWER,
    CAREER_TEACHER,
    ESSENTIALS_DRAFT,
} from "@tests/fixtures/builders/career.builder"
import type { ExperienceState, Signer } from "./career.contracts"
import { CareerErrorCode } from "./errors/career.error"
import { ExperienceAnnouncementService } from "./experience-announcement.service"
import { ExperienceAuditService } from "./experience-audit.service"
import { EXPERIENCE_NOTIFIER, type ExperienceNotifier } from "./experience-notifier.port"
import { ExperienceReviewService } from "./experience-review.service"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"

const NOW = new Date(CAREER_NOW)
const TEACHER: Signer = { subject: CAREER_TEACHER, roles: ["TEACHER"] }

const itemEntity = (state: ExperienceState = "pending-review"): CareerExperienceItemEntity =>
    Object.assign(new CareerExperienceItemEntity(), {
        id: "row-1",
        itemId: CAREER_ITEM,
        verificationCode: "AAAA-BBBB-CCCC",
        learnerId: CAREER_LEARNER,
        itemType: "essentials.concept-proved",
        part: "essentials",
        subject: "request-lifecycle@p-1",
        projectId: "p-1",
        evidence: [],
        evidenceRevision: 1,
        slotValues: { vi: {}, en: {} },
        grade: { result: "pass", criteria: [] },
        draftLine: ESSENTIALS_DRAFT,
        line: ESSENTIALS_DRAFT,
        state,
        assigneeId: CAREER_REVIEWER,
        teacherOnly: false,
        submittedAt: NOW,
        dueAt: NOW,
        signerId: null,
        signerRole: null,
        signedAt: null,
        revokedAt: null,
        returnNote: null,
        returnCount: 0,
        returnedLine: null,
        returnedEvidenceRevision: null,
        shownPublicly: false,
        revision: 1,
        createdAt: NOW,
        updatedAt: NOW,
    })

const reviewerEntity = (): CareerReviewerEntity =>
    Object.assign(new CareerReviewerEntity(), {
        id: "rev-1",
        appointmentId: "app-1",
        reviewerId: CAREER_REVIEWER,
        parts: ["essentials"],
        capacity: 5,
        conflicts: [],
        appointedBy: CAREER_TEACHER,
        appointedAt: NOW,
        endedAt: null,
    })

const build = async (
    locked: CareerExperienceItemEntity = itemEntity(),
    reloaded: CareerExperienceItemEntity = itemEntity("verified"),
) => {
    const em = mockEntityManager({
        findOne: [
            [CareerExperienceItemEntity, locked],
            [CareerExperienceItemEntity, reloaded],
            [CareerReviewerEntity, reviewerEntity()],
        ],
        find: [CareerExperienceItemEntity, [locked]],
        update: [CareerExperienceItemEntity, { affected: 1 }],
        save: [CareerExperienceItemEntity, reloaded],
    })
    fakeTransaction(em)
    const audit = mock<ExperienceAuditService>()
    const announcement = mock<ExperienceAnnouncementService>()
    const notifier = mock<ExperienceNotifier>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            ExperienceReviewService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(CAREER_NOW) },
            { provide: ExperienceAuditService, useValue: audit },
            { provide: ExperienceAnnouncementService, useValue: announcement },
            { provide: EXPERIENCE_NOTIFIER, useValue: notifier },
        ],
    }).compile()
    return { service: moduleRef.get(ExperienceReviewService), em, audit, announcement, notifier }
}

describe("ExperienceReviewService", () => {
    it("approves pending items, announces the verified item and notifies the learner", async () => {
        const { service, em, announcement, notifier } = await build(
            itemEntity("pending-review"),
            itemEntity("verified"),
        )

        const results = await service.decide({
            signer: TEACHER,
            decisions: [{ itemId: CAREER_ITEM, verdict: "approve", note: null }],
        })

        expect(results).toEqual([{ itemId: CAREER_ITEM, state: "verified", refusal: null }])
        const [manager, item] = announcement.announce.mock.calls[0] ?? []
        expect(item).toMatchObject({ state: "verified" })
        expect(manager).not.toBe(em)
        expect(notifier.notify).toHaveBeenCalledTimes(1)
    })

    it("revokes verified items with a note, announces it, and refuses missing notes", async () => {
        const { service, em, announcement } = await build(itemEntity("verified"), itemEntity("revoked"))

        await expect(service.revoke({ signer: TEACHER, itemId: CAREER_ITEM, reason: "  " })).rejects.toMatchObject({
            code: CareerErrorCode.ReviewNoteRequired,
        })
        const revoked = await service.revoke({ signer: TEACHER, itemId: CAREER_ITEM, reason: "policy" })
        expect(revoked.state).toBe("revoked")
        expect(announcement.announce).toHaveBeenCalledTimes(1)
        const [manager, item] = announcement.announce.mock.calls[0] ?? []
        expect(item).toMatchObject({ state: "revoked" })
        expect(manager).not.toBe(em)
    })

    it("reassigns pending items and escalates overdue ones", async () => {
        const { service } = await build(itemEntity("pending-review"), itemEntity("pending-review"))

        const assigned = await service.assign({ signer: TEACHER, itemId: CAREER_ITEM, reviewerId: CAREER_REVIEWER })
        const escalated = await service.escalateOverdue()

        expect(assigned.itemId).toBe(CAREER_ITEM)
        expect(escalated).toBe(1)
    })
})

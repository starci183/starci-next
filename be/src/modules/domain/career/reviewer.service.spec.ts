import { Test } from "@nestjs/testing"
import { In } from "typeorm"
import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { CAREER_NOW, CAREER_REVIEWER, CAREER_TEACHER } from "@tests/fixtures/builders/career.builder"
import { CAREER_OPTIONS } from "./career.decorators"
import type { Signer } from "./career.contracts"
import { CareerErrorCode } from "./errors/career.error"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"
import { ReviewerService } from "./reviewer.service"

const NOW = new Date(CAREER_NOW)
const TEACHER: Signer = { subject: CAREER_TEACHER, roles: ["TEACHER"] }

const reviewerEntity = (endedAt: Date | null = null): CareerReviewerEntity =>
    Object.assign(new CareerReviewerEntity(), {
        id: "row-1",
        appointmentId: "app-1",
        reviewerId: CAREER_REVIEWER,
        parts: ["essentials"],
        capacity: 5,
        conflicts: [],
        appointedBy: CAREER_TEACHER,
        appointedAt: NOW,
        endedAt,
    })

const openItem = (assigneeId: string): CareerExperienceItemEntity =>
    Object.assign(new CareerExperienceItemEntity(), { assigneeId })

const build = async (existing: CareerReviewerEntity | null = reviewerEntity()) => {
    const em = mockEntityManager({
        findOne: [CareerReviewerEntity, existing],
        find: [
            [CareerReviewerEntity, existing === null ? [] : [existing]],
            [CareerExperienceItemEntity, [openItem(CAREER_REVIEWER), openItem(CAREER_REVIEWER)]],
        ],
        save: [CareerReviewerEntity, reviewerEntity()],
    })
    fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ReviewerService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(CAREER_NOW) },
            { provide: CAREER_OPTIONS, useValue: {} },
        ],
    }).compile()
    return { service: moduleRef.get(ReviewerService), em }
}

describe("ReviewerService", () => {
    it("appoints a reviewer and lists active reviewers with open item counts", async () => {
        const { service, em } = await build(reviewerEntity())

        const appointed = await service.set({
            signer: TEACHER,
            reviewerId: CAREER_REVIEWER,
            parts: ["essentials"],
            capacity: 5,
            conflicts: [],
            end: false,
        })
        const listed = await service.list(TEACHER)

        expect(appointed.reviewerId).toBe(CAREER_REVIEWER)
        expect(listed[0]?.openItems).toBe(2)
        expect(em.find).toHaveBeenCalledWith(CareerExperienceItemEntity, expect.objectContaining({
            where: { assigneeId: In([CAREER_REVIEWER]), state: "pending-review" },
        }))
    })

    it("refuses ending a reviewer with no active appointment", async () => {
        const { service } = await build(null)

        await expect(
            service.set({
                signer: TEACHER,
                reviewerId: CAREER_REVIEWER,
                parts: [],
                capacity: null,
                conflicts: [],
                end: true,
            }),
        ).rejects.toMatchObject({ code: CareerErrorCode.ReviewerNotFound })
    })
})

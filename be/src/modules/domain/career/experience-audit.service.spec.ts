import { Test } from "@nestjs/testing"
import { mockEntityManager } from "@starci/jest-preset"
import {
    CAREER_ITEM,
    CAREER_LEARNER,
    CAREER_NOW,
    ESSENTIALS_DRAFT,
    itemRowOf,
} from "@tests/fixtures/builders/career.builder"
import { ExperienceAuditService } from "./experience-audit.service"
import { CareerReviewDecisionEntity } from "./persistence/entities/career-review-decision.entity"

describe("ExperienceAuditService append", () => {
    it("appends one row with the line, the evidence references and the assignee of the moment", async () => {
        const manager = mockEntityManager({ save: [CareerReviewDecisionEntity, new CareerReviewDecisionEntity()] })
        const item = itemRowOf({ state: "pending-review", line: ESSENTIALS_DRAFT })
        const at = new Date(CAREER_NOW)

        const moduleRef = await Test.createTestingModule({ providers: [ExperienceAuditService] }).compile()

        const appended = moduleRef.get(ExperienceAuditService).append({
            manager,
            item,
            action: "submit",
            actorId: CAREER_LEARNER,
            actorRole: "learner",
            fromState: "ai-graded",
            note: null,
            at,
        })

        await expect(appended).resolves.toBeUndefined()
        expect(manager.save).toHaveBeenCalledWith(
            CareerReviewDecisionEntity,
            expect.objectContaining({
                itemId: CAREER_ITEM,
                action: "submit",
                actorId: CAREER_LEARNER,
                actorRole: "learner",
                fromState: "ai-graded",
                toState: "pending-review",
                note: null,
                snapshot: {
                    line: ESSENTIALS_DRAFT,
                    evidence: [{ kind: "lesson-proved", ref: "request-lifecycle" }],
                    assigneeId: null,
                },
                at,
            }),
        )
    })
})

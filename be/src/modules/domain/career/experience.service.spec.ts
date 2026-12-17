import { Test } from "@nestjs/testing"
import { FakeClock, fakeIds, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { IDS } from "@modules/platform/ids"
import {
    CAREER_ITEM,
    CAREER_LEARNER,
    CAREER_NOW,
    ESSENTIALS_DRAFT,
} from "@tests/fixtures/builders/career.builder"
import { CAREER_OPTIONS } from "./career.decorators"
import { CAREER_PREMIUM, type CareerPremiumSource } from "./career-premium.port"
import type { ExperienceState } from "./career.contracts"
import { CareerErrorCode } from "./errors/career.error"
import { ExperienceAuditService } from "./experience-audit.service"
import { ExperienceService } from "./experience.service"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"

const NOW = new Date(CAREER_NOW)

const itemEntity = (state: ExperienceState = "ai-graded"): CareerExperienceItemEntity =>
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
        grade: { result: "pass", criteria: [{ criterion: "c", level: 2, evidenceQuote: "ok" }] },
        draftLine: ESSENTIALS_DRAFT,
        line: state === "ai-graded" ? null : ESSENTIALS_DRAFT,
        state,
        assigneeId: null,
        teacherOnly: false,
        submittedAt: null,
        dueAt: null,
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

const build = async (existing: CareerExperienceItemEntity | null = null, premium = true) => {
    const saved = existing ?? itemEntity("ai-graded")
    const em = mockEntityManager({
        findOne: [CareerExperienceItemEntity, existing],
        save: [CareerExperienceItemEntity, saved],
        update: [CareerExperienceItemEntity, { affected: 1 }],
        find: [CareerReviewerEntity, []],
        count: [CareerExperienceItemEntity, 0],
    })
    fakeTransaction(em)
    const audit = mock<ExperienceAuditService>()
    const entitlement = mock<CareerPremiumSource>()
    entitlement.isPremium.mockResolvedValue(premium)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ExperienceService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(CAREER_NOW) },
            { provide: IDS, useValue: fakeIds() },
            { provide: CAREER_OPTIONS, useValue: {} },
            { provide: ExperienceAuditService, useValue: audit },
            { provide: CAREER_PREMIUM, useValue: entitlement },
        ],
    }).compile()
    return { service: moduleRef.get(ExperienceService), em, audit, entitlement }
}

describe("ExperienceService", () => {
    it("produces a new ai-graded item with an audit row", async () => {
        const { service, audit } = await build(null)

        const view = await service.produce({
            learnerId: CAREER_LEARNER,
            itemType: "essentials.concept-proved",
            subject: "request-lifecycle@p-1",
            projectId: "p-1",
            evidence: [{ kind: "lesson-proved", ref: "request-lifecycle", proofForm: "proved-lesson", at: CAREER_NOW }],
            slotValues: {
                vi: { concept: "Lifecycle", project: "Shop", language: "typescript", lesson: "request-lifecycle" },
                en: { concept: "Lifecycle", project: "Shop", language: "typescript", lesson: "request-lifecycle" },
            },
            grade: { result: "pass", criteria: [{ criterion: "c", level: 2, evidenceQuote: "ok" }] },
        })

        expect(view.state).toBe("ai-graded")
        expect(audit.append).toHaveBeenCalledTimes(1)
    })

    it("refuses submit when the learner lacks Premium", async () => {
        const { service } = await build(itemEntity("ai-graded"), false)

        await expect(
            service.submit({ learnerId: CAREER_LEARNER, itemId: CAREER_ITEM, line: ESSENTIALS_DRAFT }),
        ).rejects.toMatchObject({ code: CareerErrorCode.PremiumRequired })
    })

    it("toggles visibility on verified items", async () => {
        const { service } = await build(itemEntity("verified"))

        const view = await service.show({ learnerId: CAREER_LEARNER, itemId: CAREER_ITEM, shownPublicly: true })

        expect(view.itemId).toBe(CAREER_ITEM)
    })
})

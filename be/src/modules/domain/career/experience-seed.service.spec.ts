import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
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
import type { ExperienceItemView } from "./career.contracts"
import { CareerErrorCode } from "./errors/career.error"
import { ExperienceAnnouncementService } from "./experience-announcement.service"
import { ExperienceAuditService } from "./experience-audit.service"
import { ExperienceSeedService } from "./experience-seed.service"
import { ExperienceService } from "./experience.service"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"

const NOW = new Date(CAREER_NOW)

const itemEntity = (state: "ai-graded" | "pending-review" | "verified"): CareerExperienceItemEntity =>
    Object.assign(new CareerExperienceItemEntity(), {
        id: "row-1",
        itemId: CAREER_ITEM,
        verificationCode: "AAAA-BBBB-CCCC",
        learnerId: CAREER_LEARNER,
        itemType: "projects.milestone",
        part: "projects",
        subject: "dev-seed:milestone@dev-shop",
        projectId: "dev-shop",
        evidence: [],
        evidenceRevision: 1,
        slotValues: { vi: {}, en: {} },
        grade: null,
        draftLine: ESSENTIALS_DRAFT,
        line: state === "ai-graded" ? null : ESSENTIALS_DRAFT,
        state,
        assigneeId: null,
        teacherOnly: false,
        submittedAt: state === "ai-graded" ? null : NOW,
        dueAt: null,
        signerId: state === "verified" ? CAREER_TEACHER : null,
        signerRole: state === "verified" ? "TEACHER" : null,
        signedAt: state === "verified" ? NOW : null,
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

const build = async (devSeed = true) => {
    const em = mockEntityManager({
        findOne: [CareerExperienceItemEntity, itemEntity("verified")],
        save: [CareerExperienceItemEntity, itemEntity("pending-review")],
        update: [CareerExperienceItemEntity, { affected: 1 }],
    })
    fakeTransaction(em)
    const experiences = mock<ExperienceService>()
    experiences.produce.mockResolvedValue(mock<ExperienceItemView>({ itemId: CAREER_ITEM, state: "ai-graded" }))
    const audit = mock<ExperienceAuditService>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            ExperienceSeedService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(CAREER_NOW) },
            { provide: CAREER_OPTIONS, useValue: { devSeed } },
            { provide: ExperienceService, useValue: experiences },
            { provide: ExperienceAuditService, useValue: audit },
            { provide: ExperienceAnnouncementService, useValue: mock<ExperienceAnnouncementService>() },
        ],
    }).compile()
    return { service: moduleRef.get(ExperienceSeedService), em, experiences, audit }
}

describe("ExperienceSeedService", () => {
    it("refuses seeding when devSeed is disabled or signer equals learner", async () => {
        const disabled = await build(false)
        await expect(
            disabled.service.seed({ learnerId: CAREER_LEARNER, signerId: CAREER_TEACHER }),
        ).rejects.toMatchObject({ code: CareerErrorCode.DevSeedDisabled })

        const enabled = await build(true)
        await expect(
            enabled.service.seed({ learnerId: CAREER_LEARNER, signerId: CAREER_LEARNER }),
        ).rejects.toMatchObject({ code: CareerErrorCode.SelfReview })
    })

    it("seeds the three sample items when enabled", async () => {
        const { service, experiences } = await build(true)

        const views = await service.seed({ learnerId: CAREER_LEARNER, signerId: CAREER_TEACHER })

        expect(views).toHaveLength(3)
        expect(experiences.produce).toHaveBeenCalledTimes(3)
    })
})

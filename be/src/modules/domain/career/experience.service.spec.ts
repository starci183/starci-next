import { Test } from "@nestjs/testing"
import {
    builder,
    FakeClock,
    fakeIds,
    fakeTransaction,
    mock,
    mockEntityManager,
    type MockEntityManager,
} from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { IDS } from "@modules/platform/ids"
import {
    CAREER_ITEM,
    CAREER_LEARNER,
    CAREER_NOW,
    CAREER_OTHER_LEARNER,
    CAREER_REVIEWER,
    CAREER_TEACHER,
    ESSENTIALS_DRAFT,
    ESSENTIALS_EVIDENCE,
    ESSENTIALS_SLOTS,
    PASSING_GRADE,
    produceParamsOf,
} from "@tests/fixtures/builders/career.builder"
import { CAREER_OPTIONS } from "./career.decorators"
import { CAREER_PREMIUM, type CareerPremiumSource } from "./career-premium.port"
import type { ExperienceState } from "./career.contracts"
import { CareerErrorCode } from "./errors/career.error"
import { ExperienceAnnouncementService } from "./experience-announcement.service"
import { ExperienceAuditService } from "./experience-audit.service"
import { ExperienceService } from "./experience.service"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"

const NOW = new Date(CAREER_NOW)

/** A stored ai-graded Essentials item of the learner; each spec overrides the fields it varies. */
const itemEntity = builder<CareerExperienceItemEntity>({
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
    grade: PASSING_GRADE,
    draftLine: ESSENTIALS_DRAFT,
    line: null,
    state: "ai-graded",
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

/** A submitted (non ai-graded) item carries the line it was submitted with. */
const stateItem = (state: ExperienceState): CareerExperienceItemEntity => itemEntity({ state, line: ESSENTIALS_DRAFT })

/** An appointed reviewer of the Essentials part with room for two items. */
const reviewerEntity = builder<CareerReviewerEntity>({
    id: "appointment-1",
    appointmentId: "appointment-1",
    reviewerId: CAREER_REVIEWER,
    parts: ["essentials"],
    capacity: 2,
    conflicts: [],
    appointedBy: CAREER_TEACHER,
    appointedAt: NOW,
    endedAt: null,
})

const BUSY_REVIEWER = "10000000-0000-4000-8000-0000000000d3"

/** Builds the service over a given double, for a learner with or without Premium. */
const buildWith = async (em: MockEntityManager, premium = true) => {
    fakeTransaction(em)
    const audit = mock<ExperienceAuditService>()
    const announcement = mock<ExperienceAnnouncementService>()
    const entitlement = mock<CareerPremiumSource>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(premium)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ExperienceService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(CAREER_NOW) },
            { provide: IDS, useValue: fakeIds("abcd1234") },
            { provide: CAREER_OPTIONS, useValue: {} },
            { provide: ExperienceAuditService, useValue: audit },
            { provide: ExperienceAnnouncementService, useValue: announcement },
            { provide: CAREER_PREMIUM, useValue: entitlement },
        ],
    }).compile()
    return { service: moduleRef.get(ExperienceService), em, audit, announcement, entitlement }
}

const build = (existing: CareerExperienceItemEntity | null = null, premium = true): ReturnType<typeof buildWith> =>
    buildWith(
        mockEntityManager({
            findOne: [CareerExperienceItemEntity, existing],
            save: [CareerExperienceItemEntity, existing ?? itemEntity()],
            update: [CareerExperienceItemEntity, { affected: 1 }],
            find: [CareerReviewerEntity, []],
        }),
        premium,
    )

const SUBMIT = { learnerId: CAREER_LEARNER, itemId: CAREER_ITEM, line: ESSENTIALS_DRAFT }

describe("ExperienceService produce", () => {
    it("produces a new ai-graded item with an audit row", async () => {
        const { service, audit, em } = await build(null)

        const view = await service.produce(produceParamsOf())

        expect(view.state).toBe("ai-graded")
        expect(em.save).toHaveBeenCalledWith(
            CareerExperienceItemEntity,
            expect.objectContaining({
                itemId: "abcd1234-0000-4000-8000-000000000001",
                verificationCode: "ABCD-1234-0000",
                state: "ai-graded",
                draftLine: ESSENTIALS_DRAFT,
                evidenceRevision: 1,
            }),
        )
        expect(audit.append).toHaveBeenCalledWith(expect.objectContaining({ action: "grade", fromState: null }))
    })

    it("stores a failed grade as practising with no draft line", async () => {
        const { service, em } = await build(null)

        await service.produce(produceParamsOf({ grade: { ...PASSING_GRADE, result: "fail" } }))

        expect(em.save).toHaveBeenCalledWith(
            CareerExperienceItemEntity,
            expect.objectContaining({ state: "practising", draftLine: null }),
        )
    })

    it("refuses an item type that needs a project when none is given", async () => {
        const { service, em } = await build(null)

        await expect(service.produce(produceParamsOf({ projectId: null }))).rejects.toMatchObject({
            code: CareerErrorCode.ItemTypeUnknown,
        })
        expect(em.transaction).not.toHaveBeenCalled()
    })

    it("regrades a practising item, bumping both revisions and auditing the state it left", async () => {
        const existing = itemEntity({
            state: "practising",
            grade: { ...PASSING_GRADE, result: "fail" },
            draftLine: null,
        })
        const { service, em, audit } = await build(existing)

        const view = await service.produce(produceParamsOf())

        expect(view.state).toBe("ai-graded")
        expect(em.save).toHaveBeenCalledWith(
            CareerExperienceItemEntity,
            expect.objectContaining({ evidenceRevision: 2, revision: 2, draftLine: ESSENTIALS_DRAFT }),
        )
        expect(audit.append).toHaveBeenCalledWith(expect.objectContaining({ action: "grade", fromState: "practising" }))
    })

    it("leaves an item under review untouched", async () => {
        const { service, em, audit } = await build(stateItem("pending-review"))

        const view = await service.produce(produceParamsOf())

        expect(view.state).toBe("pending-review")
        expect(em.save).not.toHaveBeenCalled()
        expect(audit.append).not.toHaveBeenCalled()
    })
})

describe("ExperienceService submit refusals", () => {
    it("refuses submit when the learner lacks Premium", async () => {
        const { service, em, entitlement } = await build(itemEntity(), false)

        await expect(service.submit(SUBMIT)).rejects.toMatchObject({ code: CareerErrorCode.PremiumRequired })
        expect(entitlement.getHasActiveEntitlement).toHaveBeenCalledWith(CAREER_LEARNER)
        expect(em.update).not.toHaveBeenCalled()
    })

    it("refuses another learner's item as not found", async () => {
        const { service } = await build(itemEntity({ learnerId: CAREER_OTHER_LEARNER }))

        await expect(service.submit(SUBMIT)).rejects.toMatchObject({ code: CareerErrorCode.ItemNotFound })
    })

    it("refuses an item that is not ai-graded or returned", async () => {
        const { service } = await build(stateItem("verified"))

        await expect(service.submit(SUBMIT)).rejects.toMatchObject({ code: CareerErrorCode.StateConflict })
    })

    it("refuses a resubmit with the same line and evidence it was returned with", async () => {
        const returned = itemEntity({
            state: "returned",
            line: ESSENTIALS_DRAFT,
            returnCount: 1,
            returnedLine: ESSENTIALS_DRAFT,
            returnedEvidenceRevision: 1,
        })
        const { service } = await build(returned)

        await expect(service.submit(SUBMIT)).rejects.toMatchObject({ code: CareerErrorCode.ResubmitUnchanged })
    })

    it("refuses a submit that lost the race on the item's revision", async () => {
        const { service } = await buildWith(
            mockEntityManager({
                findOne: [CareerExperienceItemEntity, itemEntity()],
                update: [CareerExperienceItemEntity, { affected: 0 }],
                find: [CareerReviewerEntity, []],
            }),
        )

        await expect(service.submit(SUBMIT)).rejects.toMatchObject({ code: CareerErrorCode.StateConflict })
    })
})

describe("ExperienceService submit assignment", () => {
    it("sends an item to the least loaded eligible reviewer and audits a submit", async () => {
        const { service, em, audit } = await buildWith(
            mockEntityManager({
                findOne: [
                    [CareerExperienceItemEntity, itemEntity()],
                    [CareerExperienceItemEntity, stateItem("pending-review")],
                ],
                find: [
                    [
                        CareerReviewerEntity,
                        [
                            reviewerEntity({ reviewerId: CAREER_LEARNER }),
                            reviewerEntity({ reviewerId: BUSY_REVIEWER }),
                            reviewerEntity({ reviewerId: CAREER_TEACHER, parts: ["projects"] }),
                            reviewerEntity({ reviewerId: CAREER_OTHER_LEARNER, conflicts: [CAREER_LEARNER] }),
                            reviewerEntity(),
                        ],
                    ],
                    [CareerExperienceItemEntity, [itemEntity({ assigneeId: BUSY_REVIEWER })]],
                ],
                update: [CareerExperienceItemEntity, { affected: 1 }],
            }),
        )

        const view = await service.submit(SUBMIT)

        expect(view.state).toBe("pending-review")
        expect(em.update).toHaveBeenCalledWith(
            CareerExperienceItemEntity,
            expect.objectContaining({ itemId: CAREER_ITEM, revision: 1 }),
            expect.objectContaining({
                state: "pending-review",
                assigneeId: CAREER_REVIEWER,
                teacherOnly: false,
                submittedAt: NOW,
                revision: 2,
            }),
        )
        expect(audit.append).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "submit",
                actorId: CAREER_LEARNER,
                actorRole: "learner",
                fromState: "ai-graded",
            }),
        )
    })

    it("leaves the item unassigned when no reviewer has spare capacity", async () => {
        const { service, em } = await buildWith(
            mockEntityManager({
                findOne: [CareerExperienceItemEntity, itemEntity()],
                find: [
                    [CareerReviewerEntity, [reviewerEntity({ capacity: 1 })]],
                    [CareerExperienceItemEntity, [itemEntity({ assigneeId: CAREER_REVIEWER })]],
                ],
                update: [CareerExperienceItemEntity, { affected: 1 }],
            }),
        )

        await service.submit(SUBMIT)

        expect(em.update).toHaveBeenCalledWith(
            CareerExperienceItemEntity,
            expect.anything(),
            expect.objectContaining({ assigneeId: null, teacherOnly: false }),
        )
    })
})

describe("ExperienceService submit to the teacher", () => {
    it("holds an item returned too often for the teacher and audits a resubmit", async () => {
        const returned = itemEntity({
            state: "returned",
            line: ESSENTIALS_DRAFT,
            returnCount: 3,
            returnedLine: ESSENTIALS_DRAFT,
            returnedEvidenceRevision: 1,
            evidenceRevision: 2,
        })
        const { service, em, audit } = await build(returned)

        await service.submit(SUBMIT)

        expect(em.find).not.toHaveBeenCalled()
        expect(em.update).toHaveBeenCalledWith(
            CareerExperienceItemEntity,
            expect.anything(),
            expect.objectContaining({ assigneeId: null, teacherOnly: true }),
        )
        expect(audit.append).toHaveBeenCalledWith(
            expect.objectContaining({ action: "resubmit", fromState: "returned" }),
        )
    })
})

describe("ExperienceService show", () => {
    it.each([true, false])(
        "announces the item with its next revision when shown is set to %s",
        async (shownPublicly) => {
            const { service, em, announcement } = await build(
                itemEntity({ state: "verified", line: ESSENTIALS_DRAFT, shownPublicly: !shownPublicly }),
            )

            const view = await service.show({ learnerId: CAREER_LEARNER, itemId: CAREER_ITEM, shownPublicly })

            expect(view.shownPublicly).toBe(shownPublicly)
            expect(em.update).toHaveBeenCalledWith(
                CareerExperienceItemEntity,
                { itemId: CAREER_ITEM },
                { shownPublicly, revision: 2, updatedAt: NOW },
            )
            const [manager, item] = announcement.announce.mock.calls[0] ?? []
            expect(item).toMatchObject({ item_id: CAREER_ITEM, shown_publicly: shownPublicly, revision: 2 })
            expect(manager).not.toBe(em)
        },
    )

    it("changes and announces nothing when the item already stands as asked", async () => {
        const { service, em, announcement } = await build(stateItem("verified"))

        await service.show({ learnerId: CAREER_LEARNER, itemId: CAREER_ITEM, shownPublicly: false })

        expect(em.update).not.toHaveBeenCalled()
        expect(announcement.announce).not.toHaveBeenCalled()
    })

    it("refuses an item of the learner that is not verified", async () => {
        const { service } = await buildWith(
            mockEntityManager({
                update: [CareerExperienceItemEntity, { affected: 0 }],
                findOne: [CareerExperienceItemEntity, itemEntity()],
            }),
        )

        await expect(
            service.show({ learnerId: CAREER_LEARNER, itemId: CAREER_ITEM, shownPublicly: true }),
        ).rejects.toMatchObject({ code: CareerErrorCode.NotVerified })
    })

    it("refuses an item the learner does not hold as not found", async () => {
        const { service } = await buildWith(
            mockEntityManager({
                update: [CareerExperienceItemEntity, { affected: 0 }],
                findOne: [CareerExperienceItemEntity, null],
            }),
        )

        await expect(
            service.show({ learnerId: CAREER_LEARNER, itemId: CAREER_ITEM, shownPublicly: false }),
        ).rejects.toMatchObject({ code: CareerErrorCode.ItemNotFound })
    })
})

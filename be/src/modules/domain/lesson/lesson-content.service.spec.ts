import { mock, mockEntityManager } from "@starci/jest-preset"
import type { MockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { SECRET, activityParamsOf, demoContentOf } from "@tests/fixtures/builders/lesson.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonErrorCode } from "./errors/lesson.error"
import { LessonContentService } from "./lesson-content.service"
import { LessonEntitlementService } from "./lesson-entitlement.service"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"

const LEARNER = "10000000-0000-4000-8000-000000000052"

const build = async (em: MockEntityManager, isPremium = false) => {
    const entitlement = mock<LessonEntitlementService>()
    entitlement.hasActiveEntitlement.mockResolvedValue(isPremium)
    const moduleRef = await Test.createTestingModule({
        providers: [
            LessonContentService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: LessonEntitlementService, useValue: entitlement },
        ],
    }).compile()
    return { service: moduleRef.get(LessonContentService), entitlement }
}

const versionEntityOf = (overrides: Partial<LessonVersionEntity> = {}): LessonVersionEntity =>
    Object.assign(new LessonVersionEntity(), {
        lessonId: "demo-lesson",
        version: "v1",
        category: "system-design",
        group: "distributed",
        topic: "communication-patterns",
        difficulty: "intermediate",
        minutesRead: 95,
        implementation: "typescript",
        content: demoContentOf(),
        ...overrides,
    })

describe("LessonContentService activity", () => {
    it("answers the whole stored activity with its answers, options correctness and phase", async () => {
        const em = mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf()] })
        const { service } = await build(em)

        const found = await service.activity(activityParamsOf())

        expect(found.phase).toBe("predict")
        expect(found.activity.options?.map((option) => option.isCorrect)).toEqual([true, false, false])
        expect(found.activity.answer?.explanation).toBe(`${SECRET} choice answer`)
    })

    it("answers the rubric of a graded activity in the locale asked", async () => {
        const em = mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf()] })
        const { service } = await build(em)

        const found = await service.activity(activityParamsOf({ activityId: "demo--interview", locale: "en" }))

        expect(found.phase).toBe("challenge")
        expect(found.activity.rubric?.[0]?.criterion).toBe("en: Mechanism")
        expect(found.activity.rubric?.[0]?.expectedEvidence).toBe(`${SECRET} evidence one`)
    })

    it("answers a review activity with the retrieval phase", async () => {
        const em = mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf()] })
        const { service } = await build(em)

        await expect(service.activity(activityParamsOf({ activityId: "demo--review" }))).resolves.toMatchObject({
            phase: "retrieval",
        })
    })

    it("refuses an activity the version does not hold and a version that is not stored", async () => {
        const stored = await build(mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf()] }))
        const missing = await build(mockEntityManager({ findOne: [LessonVersionEntity, null] }))

        await expect(stored.service.activity(activityParamsOf({ activityId: "demo--nothing" }))).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
        await expect(missing.service.activity(activityParamsOf({ version: "v9" }))).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
    })
})

describe("LessonContentService plan", () => {
    it("lists the graded activities a completion takes and the retrieval days the lesson authored", async () => {
        const em = mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf()] })
        const { service } = await build(em)

        const plan = await service.plan("demo-lesson", "v1")

        expect(plan.required).not.toContain("demo--review")
        expect(plan.required).toContain("demo--predict")
        expect(plan.retrieval).toEqual([{ activityId: "demo--review", afterDays: 1 }])
    })

    it("skips a retrieval activity without authored days and refuses a version that is not stored", async () => {
        const content = demoContentOf()
        const bare = {
            ...content,
            locales: {
                ...content.locales,
                vi: {
                    ...content.locales.vi,
                    retrieval: content.locales.vi.retrieval.map((activity) => ({
                        id: activity.id,
                        kind: activity.kind,
                        prompt: activity.prompt,
                        outcomeIds: activity.outcomeIds,
                    })),
                },
            },
        }
        const ok = await build(mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf({ content: bare })] }))
        const missing = await build(mockEntityManager({ findOne: [LessonVersionEntity, null] }))

        await expect(ok.service.plan("demo-lesson", "v1")).resolves.toMatchObject({ retrieval: [] })
        await expect(missing.service.plan("demo-lesson", "v9")).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
    })
})

describe("LessonContentService requireAccess", () => {
    it("lets the free phase through for a learner without Premium, without querying entitlements", async () => {
        const { service, entitlement } = await build(mockEntityManager())

        await expect(service.requireAccess({ learnerId: LEARNER, phase: "challenge" })).resolves.toBeUndefined()
        expect(entitlement.hasActiveEntitlement).not.toHaveBeenCalled()
    })

    it.each(["predict", "explore", "explain", "apply", "reflect", "retrieval"] as const)(
        "refuses the %s phase for a learner without Premium",
        async (phase) => {
            const { service, entitlement } = await build(mockEntityManager(), false)

            await expect(service.requireAccess({ learnerId: LEARNER, phase })).rejects.toMatchObject({
                code: LessonErrorCode.PremiumRequired,
            })
            expect(entitlement.hasActiveEntitlement).toHaveBeenCalledWith(LEARNER)
        },
    )

    it("lets a phase through when the teacher marked it isPremium false, without querying entitlements", async () => {
        const { service, entitlement } = await build(mockEntityManager(), false)

        await expect(
            service.requireAccess({ learnerId: LEARNER, phase: "apply", isPremium: false }),
        ).resolves.toBeUndefined()
        expect(entitlement.hasActiveEntitlement).not.toHaveBeenCalled()
    })

    it("refuses the challenge phase when the teacher marked it isPremium true", async () => {
        const { service } = await build(mockEntityManager(), false)

        await expect(
            service.requireAccess({ learnerId: LEARNER, phase: "challenge", isPremium: true }),
        ).rejects.toMatchObject({ code: LessonErrorCode.PremiumRequired })
    })

    it("lets every phase through for a learner with Premium", async () => {
        const { service } = await build(mockEntityManager(), true)

        await expect(service.requireAccess({ learnerId: LEARNER, phase: "apply" })).resolves.toBeUndefined()
    })
})

describe("LessonContentService requireAccess by Essentials part", () => {
    it("lets a free learner into Core, whatever the mark or the phase says", async () => {
        const { service } = await build(mockEntityManager(), false)

        await expect(
            service.requireAccess({ learnerId: LEARNER, phase: "explain", isPremium: true, part: "1-essential" }),
        ).resolves.toBeUndefined()
    })

    it.each(["2-source", "3-scenarios", "4-apply"] as const)(
        "refuses %s for a free learner, even with a free mark",
        async (part) => {
            const { service } = await build(mockEntityManager(), false)

            await expect(
                service.requireAccess({ learnerId: LEARNER, phase: "challenge", isPremium: false, part }),
            ).rejects.toMatchObject({ code: LessonErrorCode.PremiumRequired })
        },
    )

    it("lets a Premium learner into every part", async () => {
        const { service } = await build(mockEntityManager(), true)

        for (const part of ["1-essential", "2-source", "3-scenarios", "4-apply"] as const)
            await expect(service.requireAccess({ learnerId: LEARNER, phase: "apply", part })).resolves.toBeUndefined()
    })

    it("answers the same question as a flag", async () => {
        const { service } = await build(mockEntityManager(), false)

        await expect(service.mayReadPart(LEARNER, "1-essential")).resolves.toBe(true)
        await expect(service.mayReadPart(LEARNER, "4-apply")).resolves.toBe(false)
    })
})

describe("LessonContentService outline", () => {
    it("lists the section activities with phase, outcomes and diagnostic mark, in the asked locale", async () => {
        const em = mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf()] })
        const { service } = await build(em)

        const outline = await service.outline("demo-lesson", "v1", "en")

        expect(outline.outcomeIds.length).toBeGreaterThan(0)
        expect(outline.activities.length).toBeGreaterThan(0)
        expect(outline.activities.every((activity) => activity.phase !== undefined)).toBe(true)
        expect(JSON.stringify(outline)).not.toContain("isCorrect")
    })

    it("is not found for a version that does not exist", async () => {
        const { service } = await build(mockEntityManager({ findOne: [LessonVersionEntity, null] }))

        await expect(service.outline("demo-lesson", "v9", "vi")).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
    })
})

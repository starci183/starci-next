import { Test } from "@nestjs/testing"
import { FakeClock, mock } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_LEARNER, CAREER_NOW } from "@tests/fixtures/builders/career.builder"
import type { ExperienceItemView } from "./career.contracts"
import type { EssentialsLessonView, EssentialsProgressView } from "./essentials-evidence.policy"
import { EssentialsExperienceService } from "./essentials-experience.service"
import {
    ESSENTIALS_ATTEMPTS,
    ESSENTIALS_LESSONS,
    type EssentialsAttemptSource,
    type EssentialsLessonSource,
} from "./essentials-sources.port"
import { EXPERIENCE_PRODUCER, type ExperienceProducer } from "./experience-producer.port"

const lessonOf = (title: string): EssentialsLessonView => ({
    id: "request-lifecycle",
    title,
    implementation: "typescript",
    learningOutcomes: [{ id: "o1", text: "Guards" }],
})

const build = async () => {
    const producer = mock<ExperienceProducer>()
    producer.produce.mockResolvedValue(mock<ExperienceItemView>())
    const attempts = mock<EssentialsAttemptSource>()
    const progress: EssentialsProgressView = { outcomes: [{ id: "o1", proved: 2 }] }
    attempts.getProgress.mockResolvedValue(progress)
    const lessons = mock<EssentialsLessonSource>()
    lessons.find.mockImplementation((params) =>
        Promise.resolve(lessonOf(params.locale === "vi" ? "Lifecycle VI" : "Lifecycle")),
    )
    const moduleRef = await Test.createTestingModule({
        providers: [
            EssentialsExperienceService,
            { provide: CLOCK, useValue: new FakeClock(CAREER_NOW) },
            { provide: EXPERIENCE_PRODUCER, useValue: producer },
            { provide: ESSENTIALS_ATTEMPTS, useValue: attempts },
            { provide: ESSENTIALS_LESSONS, useValue: lessons },
        ],
    }).compile()
    return { service: moduleRef.get(EssentialsExperienceService), producer, lessons }
}

describe("EssentialsExperienceService preview", () => {
    it("reads what the item would be made from and produces nothing", async () => {
        const { service, producer } = await build()
        const project = { projectId: "p-1", title: "Shop", language: "go" }

        const params = await service.preview({ learnerId: CAREER_LEARNER, lessonId: "request-lifecycle", project })

        expect(params).toMatchObject({ subject: "request-lifecycle@p-1", projectId: "p-1" })
        expect(params.slotValues.vi["project"]).toBe("Shop")
        expect(producer.produce).not.toHaveBeenCalled()
    })
})

describe("EssentialsExperienceService with a lesson the career database does not know yet", () => {
    it("is not ready, and refuses to grade instead of storing an item about an empty lesson", async () => {
        const { service, producer, lessons } = await build()
        lessons.find.mockResolvedValue(null)
        const params = { learnerId: CAREER_LEARNER, lessonId: "request-lifecycle" }
        const project = { projectId: "p-1", title: "Shop", language: "go" }

        await expect(service.isReady(params)).resolves.toBe(false)
        await expect(service.record({ ...params, project })).rejects.toMatchObject({
            code: "CAREER_LESSON_UNAVAILABLE",
        })
        expect(producer.produce).not.toHaveBeenCalled()
    })
})

describe("EssentialsExperienceService record", () => {
    it("creates nothing for a lesson attached to no project", async () => {
        const { service, producer, lessons } = await build()

        await expect(
            service.record({ learnerId: CAREER_LEARNER, lessonId: "request-lifecycle", project: null }),
        ).resolves.toBeNull()
        expect(producer.produce).not.toHaveBeenCalled()
        expect(lessons.find).not.toHaveBeenCalled()
    })

    it("hands the producer the proved lesson of a project", async () => {
        const { service, producer } = await build()
        const project = { projectId: "p-1", title: "Shop", language: "go" }

        await service.record({ learnerId: CAREER_LEARNER, lessonId: "request-lifecycle", project })
        const params = producer.produce.mock.calls[0]?.[0]

        expect(params).toMatchObject({ learnerId: CAREER_LEARNER, subject: "request-lifecycle@p-1", projectId: "p-1" })
        expect(params?.grade.result).toBe("pass")
        expect(params?.evidence[0]?.at).toBe(CAREER_NOW)
        expect(params?.slotValues.en["concept"]).toBe("Lifecycle")
    })
})

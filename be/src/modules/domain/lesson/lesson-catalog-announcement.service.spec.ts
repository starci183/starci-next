import { Test } from "@nestjs/testing"
import { fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { demoContentOf } from "@tests/fixtures/builders/lesson.builder"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { LessonCatalogAnnouncementService } from "./lesson-catalog-announcement.service"
import { LessonRunnableService } from "./lesson-runnable.service"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"

const lessonOf = (lessonId: string): LessonVersionEntity =>
    Object.assign(new LessonVersionEntity(), {
        lessonId,
        version: "v2",
        status: "published",
        topic: "demo-topic",
        category: "backend",
        difficulty: "foundation",
        implementation: "agnostic",
        content: demoContentOf(),
        importedAt: new Date("2026-12-24T10:00:00.000Z"),
    })

describe("LessonCatalogAnnouncementService announceAll", () => {
    it("announces every live lesson with its rubric and its runnable part and answers how many", async () => {
        const em = mockEntityManager({ find: [LessonVersionEntity, [lessonOf("a"), lessonOf("b")]] })
        fakeTransaction(em)
        const bus = mock<MessageBus>()
        const logger = mock<Logger>()
        const runnables = mock<LessonRunnableService>()
        runnables.announceStored.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
        const moduleRef = await Test.createTestingModule({
            providers: [
                LessonCatalogAnnouncementService,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: BUS, useValue: bus },
                { provide: LOGGER, useValue: logger },
                { provide: LessonRunnableService, useValue: runnables },
            ],
        }).compile()

        await expect(moduleRef.get(LessonCatalogAnnouncementService).announceAll()).resolves.toBe(2)
        expect(logger.info).toHaveBeenCalledWith("lesson.catalog_announced", { lessons: 2, runnable: 1 })
        expect(runnables.announceStored.mock.calls.map(([lesson]) => lesson.lessonId)).toEqual(["a", "b"])

        expect(em.find.mock.calls[0]?.[1]).toMatchObject({ where: { status: "published" } })
        expect(bus.publish).toHaveBeenCalledTimes(2)
        expect(bus.publish.mock.calls[0]?.[0].payload).toMatchObject({
            lessonId: "a",
            grading: { implementation: "agnostic" },
        })
    })
})

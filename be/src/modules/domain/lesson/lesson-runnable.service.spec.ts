import { fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LessonRunnablePublishedEvent } from "@modules/events/learning"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { OBJECT_STORAGE_CONTENT, type ObjectStorageContent } from "@modules/integrations/object-storage"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { readJson } from "@tests/fixtures/builders/json.builder"
import { DEMO_ESSENTIAL, demoContentOf, runnableDemoContentOf } from "@tests/fixtures/builders/lesson.builder"
import { holdContentIn } from "@tests/fixtures/builders/object-storage.builder"
import { LessonErrorCode } from "./errors/lesson.error"
import type { LessonContent } from "./lesson.contracts"
import { LessonRunnableService, type RunnableLesson } from "./lesson-runnable.service"

const BUCKET = "app-objects"

const lessonOf = (content: LessonContent): RunnableLesson => ({
    lessonId: "outbox",
    version: "231d8cc57",
    contentHash: "hash-1",
    content,
})
const build = async () => {
    const transaction = fakeTransaction(mockEntityManager({}))
    const bus = mock<MessageBus>({ publish: jest.fn().mockResolvedValue(undefined) })
    const content = mock<ObjectStorageContent>()
    const buckets = holdContentIn(content, BUCKET)
    const moduleRef = await Test.createTestingModule({
        providers: [
            LessonRunnableService,
            { provide: CORE_ENTITY_MANAGER, useValue: transaction.em },
            { provide: BUS, useValue: bus },
            { provide: OBJECT_STORAGE_CONTENT, useValue: content },
        ],
    }).compile()
    return { service: moduleRef.get(LessonRunnableService), transaction, bus, held: () => buckets.get(BUCKET) }
}

describe("LessonRunnableService announceStored", () => {
    it("stores the definition and the source, and announces their claim checks once per content hash", async () => {
        const { service, transaction, bus, held } = await build()

        await expect(service.announceStored(lessonOf(runnableDemoContentOf()))).resolves.toBe(true)

        expect(transaction.commits).toBe(1)
        expect(bus.publish).toHaveBeenCalledTimes(1)
        const [event, , dedupeKey] = bus.publish.mock.calls[0] ?? []
        expect(dedupeKey).toBe("lesson-runnable:outbox:hash-1")
        const announced = LessonRunnablePublishedEvent.parse(event?.payload)
        expect(announced).toMatchObject({ lessonId: "outbox", version: "231d8cc57", bugs: null })
        const definition = held()?.get(announced.essential.key)
        expect(readJson(Buffer.from(definition?.bytes ?? new Uint8Array()).toString("utf8"))).toEqual({
            kind: "read",
            value: DEMO_ESSENTIAL,
        })
        expect(held()?.get(announced.source?.key ?? "")?.contentType).toBe("application/gzip")
    })

    it("says nothing and opens no transaction for a lesson that is not runnable", async () => {
        const { service, transaction, bus, held } = await build()

        await expect(service.announceStored(lessonOf(demoContentOf()))).resolves.toBe(false)

        expect(transaction.commits).toBe(0)
        expect(bus.publish).not.toHaveBeenCalled()
        expect(held()).toBeUndefined()
    })
})

describe("LessonRunnableService claimCheckOf", () => {
    it("has no announcement in an app without a bus", async () => {
        const content = mock<ObjectStorageContent>()
        const moduleRef = await Test.createTestingModule({
            providers: [
                LessonRunnableService,
                { provide: CORE_ENTITY_MANAGER, useValue: mockEntityManager({}) },
                { provide: OBJECT_STORAGE_CONTENT, useValue: content },
            ],
        }).compile()

        await expect(
            moduleRef.get(LessonRunnableService).claimCheckOf(lessonOf(runnableDemoContentOf())),
        ).resolves.toBeNull()
        expect(content.putContent).not.toHaveBeenCalled()
    })

    it("refuses an app that has a bus and no object storage", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [
                LessonRunnableService,
                { provide: CORE_ENTITY_MANAGER, useValue: mockEntityManager({}) },
                { provide: BUS, useValue: mock<MessageBus>() },
            ],
        }).compile()

        await expect(
            moduleRef.get(LessonRunnableService).claimCheckOf(lessonOf(runnableDemoContentOf())),
        ).rejects.toMatchObject({ code: LessonErrorCode.ContentStoreMissing })
    })
})

describe("LessonRunnableService announce", () => {
    it("publishes nothing when there is no announcement", async () => {
        const { service, transaction, bus } = await build()

        await service.announce(transaction.em, lessonOf(runnableDemoContentOf()), null)

        expect(bus.publish).not.toHaveBeenCalled()
    })
})

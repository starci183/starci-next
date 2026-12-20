import { randomBytes } from "node:crypto"
import { gzipSync } from "node:zlib"
import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager, type MockEntityManager } from "@starci/jest-preset"
import {
    CAREER_CONTENT_EVENT_ID,
    CAREER_HARNESS_BUILD,
    CAREER_LESSON_ESSENTIAL,
    careerHarnessPackFields,
    careerLessonRunnableFields,
    type CareerContentRefFields,
} from "@tests/fixtures/builders/career-content.builder"
import { holdContentIn } from "@tests/fixtures/builders/object-storage.builder"
import { HarnessPackPublishedEvent } from "@modules/events/learning"
import {
    OBJECT_STORAGE_CONTENT,
    ObjectStorageErrorCode,
    type ObjectStorageContent,
} from "@modules/integrations/object-storage"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { CareerContentProjection } from "./career-content.projection"
import { CareerHarnessPackProjectionEntity } from "./career-harness-pack.projection-entity"
import { CareerLessonRunnableProjectionEntity } from "./career-lesson-runnable.projection-entity"

const NOW = new Date("2026-12-20T10:00:00.000Z")
const BUCKET = "app-objects"
const ODD_BUILD = { id: "odd" }
const PARTIAL_ESSENTIAL = { opener: [] }
/** Past the 1 MiB default message limit of NATS, the size a payload that carried the bytes would break at. */
const PAST_BUS_LIMIT = 3 * 1024 * 1024

const jsonOf = (value: unknown): Uint8Array => Buffer.from(JSON.stringify(value), "utf8")

const harnessRow = (...args: Parameters<typeof careerHarnessPackFields>): CareerHarnessPackProjectionEntity =>
    Object.assign(new CareerHarnessPackProjectionEntity(), careerHarnessPackFields(...args))

const lessonRow = (...args: Parameters<typeof careerLessonRunnableFields>): CareerLessonRunnableProjectionEntity =>
    Object.assign(new CareerLessonRunnableProjectionEntity(), careerLessonRunnableFields(...args))

const build = async (em: MockEntityManager) => {
    const content = mock<ObjectStorageContent>()
    const buckets = holdContentIn(content, BUCKET)
    const moduleRef = await Test.createTestingModule({
        providers: [
            CareerContentProjection,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: OBJECT_STORAGE_CONTENT, useValue: content },
        ],
    }).compile()
    return { projection: moduleRef.get(CareerContentProjection), content, buckets }
}

describe("CareerContentProjection claim check past the bus limit", () => {
    it("carries a 3 MiB harness tarball from learning's announcement to a device download, the event a few hundred bytes", async () => {
        const em = mockEntityManager({ save: [CareerHarnessPackProjectionEntity, new CareerHarnessPackProjectionEntity()] })
        const { projection, content } = await build(em)
        const tarball = gzipSync(randomBytes(PAST_BUS_LIMIT))
        expect(tarball.length).toBeGreaterThan(PAST_BUS_LIMIT)
        // Learning's side: the bytes go to object storage, the event names them.
        const announced = HarnessPackPublishedEvent.create(
            {
                kind: "build",
                key: "shop",
                version: "c0ffee",
                pack: await content.putContent(tarball, "application/gzip"),
                build: await content.putContent(jsonOf(CAREER_HARNESS_BUILD), "application/json"),
            },
            "harness-pack:build:shop:h1",
        )
        expect(JSON.stringify(announced.payload).length).toBeLessThan(1024)

        // Career's side: the worker writes the row from the event as the bus delivers it, the relay reads the pack by its hash.
        await projection.recomputeHarnessPack({
            payload: HarnessPackPublishedEvent.parse(announced.payload),
            sourceEventId: CAREER_CONTENT_EVENT_ID,
        })
        const saved =
            em.save.mock.calls
                .map((call) => call[1])
                .find((row): row is CareerHarnessPackProjectionEntity => row instanceof CareerHarnessPackProjectionEntity) ?? null
        expect(saved).toMatchObject({ packSize: tarball.length, build: CAREER_HARNESS_BUILD })
        em.findOne.mockResolvedValue(saved)

        await expect(projection.getPackHead("build", "shop")).resolves.toEqual({
            sha256: announced.payload.pack.sha256,
            commit: "c0ffee",
            size: tarball.length,
        })
        const downloaded = await projection.getPack("build", "shop")
        expect(Buffer.from(downloaded?.content ?? new Uint8Array()).equals(tarball)).toBe(true)
    })

    it("hands a 3 MiB lesson source tarball by its claim check", async () => {
        const em = mockEntityManager()
        const { projection, content } = await build(em)
        const tarball = gzipSync(randomBytes(PAST_BUS_LIMIT))
        const ref = await content.putContent(tarball, "application/gzip")
        em.findOne.mockResolvedValue(lessonRow(ref))

        const pack = await projection.getSourceArchive("outbox")

        expect(pack).toMatchObject({ lessonId: "outbox", commit: "c0ffee", sha256: ref.sha256 })
        expect(pack?.content.equals(tarball)).toBe(true)
    })
})

describe("CareerContentProjection recompute", () => {
    it("reads the Essentials definition from object storage into the row and keeps the tarballs as claim checks", async () => {
        const em = mockEntityManager({ save: [CareerLessonRunnableProjectionEntity, new CareerLessonRunnableProjectionEntity()] })
        const { projection, content } = await build(em)
        const source = await content.putContent(Buffer.from("src"), "application/gzip")

        await projection.recomputeLessonRunnable({
            payload: {
                lessonId: "outbox",
                version: "c0ffee",
                essential: await content.putContent(jsonOf(CAREER_LESSON_ESSENTIAL), "application/json"),
                source,
                bugs: null,
            },
            sourceEventId: CAREER_CONTENT_EVENT_ID,
        })

        expect(em.save).toHaveBeenCalledWith(CareerLessonRunnableProjectionEntity, lessonRow(source))
    })

    it("fails the delivery (so the bus retries) while an object the event names is not in the store", async () => {
        const em = mockEntityManager()
        const { projection } = await build(em)
        const missing: CareerContentRefFields = { key: `sha256/${"0".repeat(64)}`, sha256: "0".repeat(64), size: 2 }

        await expect(
            projection.recomputeLessonRunnable({
                payload: { lessonId: "outbox", version: "c0ffee", essential: missing, source: null, bugs: null },
                sourceEventId: CAREER_CONTENT_EVENT_ID,
            }),
        ).rejects.toMatchObject({ code: ObjectStorageErrorCode.ContentMissing })
        expect(em.save).not.toHaveBeenCalled()
    })
})

describe("CareerContentProjection harness reads", () => {
    it("lists the stored builds, leaving out a record of another shape", async () => {
        const em = mockEntityManager()
        const { projection } = await build(em)
        const ref = { key: `sha256/${"a".repeat(64)}`, sha256: "a".repeat(64), size: 3 }
        em.find.mockResolvedValue([harnessRow(ref), harnessRow(ref, "build", "odd", ODD_BUILD)])

        await expect(projection.getStoredBuilds()).resolves.toEqual([CAREER_HARNESS_BUILD])
    })

    it("answers null for a pack not stored, and refuses bytes that are not the ones the row names", async () => {
        const em = mockEntityManager()
        const { projection, content, buckets } = await build(em)
        const ref = await content.putContent(Buffer.from("tgz"), "application/gzip")
        buckets.get(BUCKET)?.set(ref.key, { bytes: Buffer.from("TGZ"), contentType: "application/gzip" })
        em.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(harnessRow(ref, "trap", "t"))

        await expect(projection.getPack("build", "none")).resolves.toBeNull()
        await expect(projection.getPack("trap", "t")).rejects.toMatchObject({ code: ObjectStorageErrorCode.ContentMismatch })
    })
})

describe("CareerContentProjection lesson reads", () => {
    it("hands the runnable snapshot with the heads of its tarballs, and null for one not stored or not runnable", async () => {
        const em = mockEntityManager()
        const { projection } = await build(em)
        const ref = { key: `sha256/${"b".repeat(64)}`, sha256: "b".repeat(64), size: 3 }
        em.findOne
            .mockResolvedValueOnce(lessonRow(ref))
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(lessonRow(ref, PARTIAL_ESSENTIAL))

        await expect(projection.getRunnable("outbox")).resolves.toEqual({
            version: "c0ffee",
            essential: CAREER_LESSON_ESSENTIAL,
            source: { sha256: ref.sha256, size: 3 },
            bugs: null,
        })
        await expect(projection.getRunnable("none")).resolves.toBeNull()
        await expect(projection.getRunnable("outbox")).resolves.toBeNull()
    })

    it("answers null for a bug pack the lesson does not ship and for a lesson not stored", async () => {
        const em = mockEntityManager()
        const { projection } = await build(em)
        em.findOne.mockResolvedValueOnce(lessonRow(null)).mockResolvedValueOnce(null)

        await expect(projection.getBugsArchive("outbox")).resolves.toBeNull()
        await expect(projection.getSourceArchive("none")).resolves.toBeNull()
    })
})

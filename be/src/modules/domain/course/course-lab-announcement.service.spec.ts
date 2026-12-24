import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { CourseLabPublishedEvent, type CourseLabPublishedPayload } from "@modules/events/learning"
import { OBJECT_STORAGE_CONTENT, type ObjectStorageContent } from "@modules/integrations/object-storage"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { holdContentIn } from "@tests/fixtures/builders/object-storage.builder"
import {
    conceptGraphRecordFixture,
    courseRecordFixture,
    labFilesRecordFixture,
    labRecordFixture,
} from "./course-case-view.policy.spec"
import { CourseLabAnnouncementService } from "./course-lab-announcement.service"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"
import { CourseCourseEntity } from "./persistence/entities/course-course.entity"
import { CourseLabAnnouncementEntity } from "./persistence/entities/course-lab-announcement.entity"
import { CourseLabFileEntity } from "./persistence/entities/course-lab-file.entity"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

const NOW = "2026-12-24T02:00:00.000Z"
const BUCKET = "app-objects"
const LESSON = "saga-compensation"
const HIDDEN_TEXT = "SECRET-GRADER"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'

const build = async () => {
    const em = mockEntityManager({
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    const announcements = new Map<string, CourseLabAnnouncementEntity>()
    const live = {
        courses: [Object.assign(new CourseCourseEntity(), { courseId: "shop-giay", record: courseRecordFixture() })],
        labs: [Object.assign(new CourseLabEntity(), { lessonId: LESSON, record: labRecordFixture() })],
        files: [Object.assign(new CourseLabFileEntity(), { lessonId: LESSON, record: labFilesRecordFixture() })],
        graph: conceptGraphRecordFixture(),
    }
    em.find.mockImplementation((entity: unknown) => {
        if (entity === CourseLabAnnouncementEntity) return Promise.resolve([...announcements.values()])
        if (entity === CourseCourseEntity) return Promise.resolve(live.courses)
        if (entity === CourseLabEntity) return Promise.resolve(live.labs)
        return Promise.resolve(live.files)
    })
    em.findOne.mockImplementation(() =>
        Promise.resolve(Object.assign(new CourseConceptGraphEntity(), { record: live.graph })),
    )
    em.upsert.mockImplementation((entity: unknown, row: unknown) => {
        if (entity === CourseLabAnnouncementEntity) {
            const announcement = Object.assign(new CourseLabAnnouncementEntity(), row)
            announcements.set(announcement.lessonId, announcement)
        }
        return Promise.resolve({ identifiers: [], generatedMaps: [], raw: [] })
    })
    const bus = mock<MessageBus>()
    bus.publish.mockResolvedValue(undefined)
    const content = mock<ObjectStorageContent>()
    holdContentIn(content, BUCKET)
    const moduleRef = await Test.createTestingModule({
        providers: [
            CourseLabAnnouncementService,
            { provide: CORE_ENTITY_MANAGER, useValue: fakeTransaction(em).em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LOGGER, useValue: mock<Logger>() },
            { provide: BUS, useValue: bus },
            { provide: OBJECT_STORAGE_CONTENT, useValue: content },
        ],
    }).compile()
    const published = (): ReadonlyArray<CourseLabPublishedPayload> =>
        bus.publish.mock.calls.map(([event]) => CourseLabPublishedEvent.parse(event.payload))
    return { service: moduleRef.get(CourseLabAnnouncementService), live, bus, content, published }
}

describe("CourseLabAnnouncementService", () => {
    it("announces a live lab as claim checks: the documents are in the store, no file is in the event", async () => {
        const { service, bus, content, published } = await build()

        await expect(service.announceAll()).resolves.toEqual({ announced: 1, withdrawn: 0, unchanged: 0 })

        const [payload] = published()
        expect(payload).toMatchObject({ courseId: "shop-giay", lessonId: LESSON, revision: 1, isFree: false })
        expect(JSON.stringify(bus.publish.mock.calls)).not.toContain(HIDDEN_TEXT)
        const lab = payload?.lab ?? null
        if (lab === null) throw new CourseError({ code: CourseErrorCode.LessonNotFound })
        await expect(content.requireJsonContent(lab.contract)).resolves.toMatchObject({
            lab: "shop-giay",
            project: `starci-shop-giay-${LESSON}`,
        })
        const learnerFiles = JSON.stringify([
            await content.requireJsonContent(lab.contract),
            await content.requireJsonContent(lab.bugs),
        ])
        expect(learnerFiles).not.toContain(HIDDEN_TEXT)
        expect(JSON.stringify(await content.requireJsonContent(lab.hidden))).toContain(HIDDEN_TEXT)
    })

    it("says nothing the second time", async () => {
        const { service, bus } = await build()
        await service.announceAll()

        await expect(service.announceAll()).resolves.toEqual({ announced: 0, withdrawn: 0, unchanged: 1 })

        expect(bus.publish).toHaveBeenCalledTimes(1)
    })

    it("numbers every change, so content that goes back to an earlier state is news again", async () => {
        const { service, live, bus, published } = await build()
        await service.announceAll()
        const [first] = live.files
        live.files = [
            Object.assign(new CourseLabFileEntity(), {
                lessonId: LESSON,
                record: { ...labFilesRecordFixture(), base: "c0-other" },
            }),
        ]
        await service.announceAll()
        live.files = first === undefined ? [] : [first]
        await service.announceAll()

        expect(published().map((each) => each.revision)).toEqual([1, 2, 3])
        expect(published()[2]?.lab).toEqual(published()[0]?.lab)
        expect(new Set(bus.publish.mock.calls.map(([, , correlationId]) => correlationId)).size).toBe(3)
    })

    it("announces a lab the concept graph made free", async () => {
        const { service, live, published } = await build()
        await service.announceAll()
        const graph = conceptGraphRecordFixture()
        live.graph = {
            ...graph,
            clusters: [
                { id: "foundations", vi: "Foundations vi" },
                { id: "consistency", vi: "Consistency vi", free: true },
            ],
        }

        await service.afterImport()

        expect(published().map((each) => each.isFree)).toEqual([false, true])
    })

    it("withdraws a lab that is live no more, once", async () => {
        const { service, live, published } = await build()
        await service.announceAll()
        live.courses = []

        await expect(service.announceAll()).resolves.toEqual({ announced: 0, withdrawn: 1, unchanged: 0 })
        await expect(service.announceAll()).resolves.toEqual({ announced: 0, withdrawn: 0, unchanged: 0 })

        expect(published()[1]).toMatchObject({ lessonId: LESSON, revision: 2, isFree: false, lab: null })
    })
})

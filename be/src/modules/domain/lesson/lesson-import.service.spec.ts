import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import type { MockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import {
    DEMO_SOURCE_KEY,
    demoFilesOf,
    demoLocaleFilesOf,
    demoModuleStepsOf,
    demoTopicCatalogOf,
} from "@tests/fixtures/builders/lesson.builder"
import { LessonRunnablePublishedEvent } from "@modules/events/learning"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { OBJECT_STORAGE_CONTENT, type ObjectStorageContent } from "@modules/integrations/object-storage"
import { readJson } from "@tests/fixtures/builders/json.builder"
import { isRecord } from "@modules/platform/primitives"
import { holdContentIn } from "@tests/fixtures/builders/object-storage.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { LessonErrorCode } from "./errors/lesson.error"
import { contentHashOf } from "./lesson-draft.policy"
import { LessonImportService } from "./lesson-import.service"
import type { LessonTopicCatalog } from "./lesson-topic.contracts"
import { LESSON_TOPIC_CATALOG } from "./lesson.decorators"
import { LESSON_SOURCE, type LessonSourceReader } from "./lesson-source.port"
import type { LessonSourceFile } from "./lesson-import.contracts"
import { LessonTopicEntity } from "./persistence/entities/lesson-topic.entity"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"
import { field, lessonFiles } from "@tests/fixtures/builders/raw-lesson.builder"

const NOW = "2026-11-08T10:00:00.000Z"
const DIRECTORY = "concepts"
const REF = "231d8cc57"

const invalidFolderFiles = (): Array<LessonSourceFile> => demoFilesOf().filter((file) => file.path !== "en.md")

const INSERT_OK = { identifiers: [{ id: "1" }], raw: [{ lesson_id: "demo-lesson" }] }
const INSERT_EMPTY = { identifiers: [], raw: [] }

const build = async (em: MockEntityManager, folders: Record<string, ReadonlyArray<LessonSourceFile>>) => {
    const source = mock<LessonSourceReader>()
    source.folders.mockResolvedValue(Object.keys(folders))
    source.modules.mockImplementation((_directory, module) => Promise.resolve(demoModuleStepsOf(module.index)))
    source.read.mockImplementation((_directory, folder) => Promise.resolve(folders[folder] ?? []))
    const logger = mock<Logger>()
    const transaction = fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            LessonImportService,
            { provide: CORE_ENTITY_MANAGER, useValue: transaction.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LESSON_SOURCE, useValue: source },
            { provide: LESSON_TOPIC_CATALOG, useValue: mock<LessonTopicCatalog>(demoTopicCatalogOf()) },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(LessonImportService), source, logger, transaction }
}

describe("LessonImportService import", () => {
    it("stores a valid folder as the new live version and reports its counts, version and hashes", async () => {
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, null],
            update: [LessonVersionEntity, {}],
            upsert: [LessonTopicEntity, {}],
        })
        queueQueryBuilders(em, [{ execute: INSERT_OK }])
        const files = demoFilesOf()
        const { service, logger, transaction } = await build(em, { "2-demo-lesson": files })

        const reports = await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(reports).toEqual([
            {
                folder: "2-demo-lesson",
                id: "demo-lesson",
                version: REF,
                status: "created",
                contentHash: contentHashOf(files),
                files: files.length,
                sections: 6,
                activities: 6,
                issues: [],
            },
        ])
        expect(logger.info).toHaveBeenCalledWith("lesson.imported", reports[0])
        expect(transaction.commits).toBe(1)
        expect(em.update).toHaveBeenCalledWith(
            LessonVersionEntity,
            { lessonId: "demo-lesson", status: "published" },
            { status: "superseded" },
        )
        expect(em.upsert).toHaveBeenCalledWith(
            LessonTopicEntity,
            expect.objectContaining({
                topic: "demo-topic",
                title: "Demo topic",
                sourceNote: "Demo course module 0 and 1",
                description: "About the demo topic.",
                prerequisites: ["Know the demo."],
                related: ["plain-topic"],
                path: [...demoModuleStepsOf(0), ...demoModuleStepsOf(1)].map((step, index) => ({
                    ...step,
                    order: index + 1,
                })),
            }),
            ["topic"],
        )
    })
})

describe("LessonImportService import of a topic without page copy", () => {
    it("stores the topic with no description, prerequisites or related topics", async () => {
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, null],
            update: [LessonVersionEntity, {}],
            upsert: [LessonTopicEntity, {}],
        })
        queueQueryBuilders(em, [{ execute: INSERT_OK }])
        const { service, source } = await build(em, { "2-beta": demoFilesOf() })

        await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(em.upsert).toHaveBeenCalledWith(
            LessonTopicEntity,
            expect.objectContaining({
                topic: "plain-topic",
                title: "Plain topic",
                sourceNote: "Nowhere",
                description: null,
                prerequisites: null,
                related: null,
                path: [],
            }),
            ["topic"],
        )
        expect(source.modules).not.toHaveBeenCalled()
    })
})

describe("LessonImportService import of a stored version", () => {
    it("leaves an identical version alone: no write, a report that says unchanged", async () => {
        const files = demoFilesOf()
        const em = mockEntityManager({
            findOne: [
                LessonVersionEntity,
                Object.assign(new LessonVersionEntity(), {
                    contentHash: contentHashOf(files),
                    sourceKey: DEMO_SOURCE_KEY,
                }),
            ],
        })
        const { service, transaction } = await build(em, { "2-demo-lesson": files })

        const reports = await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(reports.map((report) => report.status)).toEqual(["unchanged"])
        expect(transaction.commits).toBe(0)
        expect(em.update).not.toHaveBeenCalled()
    })

    it("repoints an identical version whose topic path row changed, without touching its content", async () => {
        const files = demoFilesOf()
        const em = mockEntityManager({
            findOne: [
                LessonVersionEntity,
                Object.assign(new LessonVersionEntity(), {
                    contentHash: contentHashOf(files),
                    sourceKey: "courses/old/modules/0-a/contents/0-b",
                }),
            ],
            update: [LessonVersionEntity, {}],
        })
        const { service, transaction } = await build(em, { "2-demo-lesson": files })

        const reports = await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(reports.map((report) => report.status)).toEqual(["relinked"])
        expect(transaction.commits).toBe(0)
        expect(em.update).toHaveBeenCalledWith(
            LessonVersionEntity,
            { lessonId: "demo-lesson", version: REF },
            { sourceKey: DEMO_SOURCE_KEY },
        )
    })

    it("refuses other bytes under a stored version, writes nothing and fails after reporting", async () => {
        const files = demoFilesOf()
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, Object.assign(new LessonVersionEntity(), { contentHash: "0".repeat(64) })],
        })
        const { service, logger, transaction } = await build(em, { "2-demo-lesson": files })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toMatchObject({
            code: LessonErrorCode.VersionImmutable,
            params: { folders: "2-demo-lesson" },
        })

        expect(transaction.commits).toBe(0)
        expect(logger.info).toHaveBeenCalledWith(
            "lesson.imported",
            expect.objectContaining({
                status: "refused",
                issues: [
                    {
                        path: "2-demo-lesson",
                        field: "",
                        message: `version ${REF} is stored with hash ${"0".repeat(64)}, the source has ${contentHashOf(files)}`,
                    },
                ],
            }),
        )
    })
})

describe("LessonImportService import failures", () => {
    it("never touches the database for an invalid folder and still stores the valid one beside it", async () => {
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, null],
            update: [LessonVersionEntity, {}],
            upsert: [LessonTopicEntity, {}],
        })
        queueQueryBuilders(em, [{ execute: INSERT_OK }])
        const { service, logger } = await build(em, {
            "1-broken": invalidFolderFiles(),
            "2-demo-lesson": demoFilesOf(),
        })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toMatchObject({
            code: LessonErrorCode.ContentInvalid,
            params: { folders: "1-broken" },
        })

        expect(em.upsert).toHaveBeenCalledTimes(1)
        expect(logger.info).toHaveBeenCalledWith(
            "lesson.imported",
            expect.objectContaining({
                folder: "1-broken",
                status: "invalid",
                sections: 0,
                activities: 0,
                issues: [{ path: "en.md", field: "", message: "is missing" }],
            }),
        )
    })

    it("reports a refused folder before an invalid one when both fail", async () => {
        const files = demoFilesOf()
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, Object.assign(new LessonVersionEntity(), { contentHash: "0".repeat(64) })],
        })
        const { service } = await build(em, { "1-broken": invalidFolderFiles(), "2-demo-lesson": files })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toMatchObject({
            code: LessonErrorCode.VersionImmutable,
            params: { folders: "1-broken, 2-demo-lesson" },
        })
    })

    it("imports only the folders it is asked for, ignoring empty names in the list", async () => {
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, null],
            update: [LessonVersionEntity, {}],
            upsert: [LessonTopicEntity, {}],
        })
        queueQueryBuilders(em, [{ execute: INSERT_OK }])
        const { service, source } = await build(em, {
            "1-other": demoLocaleFilesOf("vi"),
            "2-demo-lesson": demoFilesOf(),
        })

        const reports = await service.import({ directory: DIRECTORY, ref: REF, only: "2-demo-lesson,," })

        expect(reports.map((report) => report.folder)).toEqual(["2-demo-lesson"])
        expect(source.read).toHaveBeenCalledTimes(1)
    })
})

describe("LessonImportService import arguments", () => {
    it("refuses a folder the listing does not hold, naming it", async () => {
        const { service } = await build(mockEntityManager(), { "2-demo-lesson": demoFilesOf() })

        await expect(
            service.import({ directory: DIRECTORY, ref: REF, only: "2-demo-lesson,9-gone" }),
        ).rejects.toMatchObject({
            code: LessonErrorCode.ImportRejected,
            params: { folders: "9-gone" },
        })
    })

    it("refuses a call without a directory or without a version label", async () => {
        const { service, source } = await build(mockEntityManager(), {})

        await expect(service.import({ directory: " ", ref: REF, only: "" })).rejects.toMatchObject({
            code: LessonErrorCode.ImportRejected,
        })
        await expect(service.import({ directory: DIRECTORY, ref: "", only: "" })).rejects.toMatchObject({
            code: LessonErrorCode.ImportRejected,
        })
        expect(source.folders).not.toHaveBeenCalled()
    })

    it("rolls the supersede back and refuses when another import stored the same version first", async () => {
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, null],
            update: [LessonVersionEntity, {}],
            upsert: [LessonTopicEntity, {}],
        })
        queueQueryBuilders(em, [{ execute: INSERT_EMPTY }])
        const { service, transaction } = await build(em, { "2-demo-lesson": demoFilesOf() })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toMatchObject({
            code: LessonErrorCode.VersionImmutable,
        })

        expect(transaction.rollbacks).toBe(1)
        expect(transaction.committedWrites).toEqual([])
    })
})

describe("LessonImportService import of the topic-based format", () => {
    const TOPIC_FILE =
        "title: API Reliability\nfrom: seed standard\nmodules: []\ndetails:\n  description: D\n  prerequisites: [P]\n  related: [caching]\n"

    it("reads the topic page from topic.yaml beside the lessons, though the catalog of the code does not know the topic", async () => {
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, null],
            update: [LessonVersionEntity, {}],
            upsert: [LessonTopicEntity, {}],
        })
        queueQueryBuilders(em, [{ execute: INSERT_OK }])
        const files = lessonFiles(field("category", "backend"))
        const source = mock<LessonSourceReader>()
        source.folders.mockImplementation((directory) =>
            Promise.resolve(directory === "raw-essentials" ? ["api-reliability"] : ["outbox"]),
        )
        source.read.mockResolvedValue(files)
        source.topicFile.mockResolvedValue(TOPIC_FILE)
        source.modules.mockResolvedValue([])
        const moduleRef = await Test.createTestingModule({
            providers: [
                LessonImportService,
                { provide: CORE_ENTITY_MANAGER, useValue: fakeTransaction(em).em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
                { provide: LESSON_SOURCE, useValue: source },
                { provide: LESSON_TOPIC_CATALOG, useValue: mock<LessonTopicCatalog>(demoTopicCatalogOf()) },
                { provide: LOGGER, useValue: mock<Logger>() },
            ],
        }).compile()

        const reports = await moduleRef
            .get(LessonImportService)
            .import({ directory: "raw-essentials", ref: REF, only: "" })

        expect(reports[0]).toMatchObject({ folder: "api-reliability/outbox", id: "outbox", status: "created" })
        expect(source.topicFile).toHaveBeenCalledWith("raw-essentials", "api-reliability")
        expect(em.upsert).toHaveBeenCalledWith(
            LessonTopicEntity,
            {
                topic: "api-reliability",
                title: "API Reliability",
                sourceNote: "seed standard",
                description: "D",
                prerequisites: ["P"],
                related: ["caching"],
                path: [],
                ref: REF,
                importedAt: new Date(NOW),
            },
            ["topic"],
        )
    })
})

describe("LessonImportService runnable announcement", () => {
    it("stores a runnable lesson's content in object storage and announces its claim checks in the store transaction", async () => {
        const em = mockEntityManager({
            findOne: [LessonVersionEntity, null],
            update: [LessonVersionEntity, {}],
            upsert: [LessonTopicEntity, {}],
        })
        queueQueryBuilders(em, [{ execute: INSERT_OK }])
        const files = lessonFiles(field("category", "backend"))
        const source = mock<LessonSourceReader>()
        source.folders.mockImplementation((directory) =>
            Promise.resolve(directory === "raw-essentials" ? ["api-reliability"] : ["outbox"]),
        )
        source.read.mockResolvedValue(files)
        source.topicFile.mockResolvedValue("title: API Reliability\nfrom: seed standard\nmodules: []\n")
        source.modules.mockResolvedValue([])
        const bus = mock<MessageBus>({ publish: jest.fn().mockResolvedValue(undefined) })
        const content = mock<ObjectStorageContent>()
        const buckets = holdContentIn(content, "app-objects")
        const transaction = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                LessonImportService,
                { provide: CORE_ENTITY_MANAGER, useValue: transaction.em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
                { provide: LESSON_SOURCE, useValue: source },
                { provide: LESSON_TOPIC_CATALOG, useValue: mock<LessonTopicCatalog>(demoTopicCatalogOf()) },
                { provide: LOGGER, useValue: mock<Logger>() },
                { provide: BUS, useValue: bus },
                { provide: OBJECT_STORAGE_CONTENT, useValue: content },
            ],
        }).compile()

        const reports = await moduleRef
            .get(LessonImportService)
            .import({ directory: "raw-essentials", ref: REF, only: "" })

        const topics = bus.publish.mock.calls.map((call) => call[0].topic)
        expect(topics).toEqual(["learning.lesson-catalog-updated", "learning.lesson-runnable-published"])
        const runnable = bus.publish.mock.calls[1]
        const announced = LessonRunnablePublishedEvent.parse(runnable?.[0].payload)
        expect(announced).toMatchObject({ lessonId: "outbox", version: REF })
        const essential = buckets.get("app-objects")?.get(announced.essential.key)
        const document = readJson(Buffer.from(essential?.bytes ?? new Uint8Array()).toString("utf8"))
        expect(document.kind).toBe("read")
        expect(document.kind === "read" && isRecord(document.value) ? Object.keys(document.value) : []).toEqual(
            expect.arrayContaining(["scenarios", "challenges"]),
        )
        expect(runnable?.[2]).toBe(`lesson-runnable:outbox:${reports[0]?.contentHash ?? ""}`)
        expect(transaction.commits).toBe(1)
    })
})

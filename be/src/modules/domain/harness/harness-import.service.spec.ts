import { randomBytes } from "node:crypto"
import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { harnessRawFiles } from "@tests/fixtures/builders/harness.builder"
import { CLOCK } from "@modules/platform/clock"
import { HarnessPackPublishedEvent } from "@modules/events/learning"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { OBJECT_STORAGE_CONTENT, type ObjectStorageContent } from "@modules/integrations/object-storage"
import { readJson } from "@tests/fixtures/builders/json.builder"
import { holdContentIn } from "@tests/fixtures/builders/object-storage.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { HarnessErrorCode } from "./errors/harness.error"
import { convertRawHarness } from "./harness-raw.policy"
import { HarnessImportService } from "./harness-import.service"
import { HARNESS_SOURCE, type HarnessSourceReader } from "./harness-source.port"
import { storeItemsOf, type HarnessStoreItem } from "./harness-store.policy"
import { HarnessContentEntity } from "./persistence/entities/harness-content.entity"

const NOW = new Date("2026-11-17T03:00:00.000Z")
const BUCKET = "app-objects"
const ITEMS = storeItemsOf(convertRawHarness(harnessRawFiles()))

interface ContentHashStub {
    readonly contentHash: string
    readonly version?: string
    readonly pack?: Buffer
}

interface HarnessImportStubs {
    readonly live?: ContentHashStub | null
    readonly version?: ContentHashStub | null
}

const contentEntityOf = (stub: ContentHashStub | null | undefined): HarnessContentEntity | null =>
    stub === undefined || stub === null ? null : Object.assign(new HarnessContentEntity(), stub)

const build = async (stubs: HarnessImportStubs = {}, files = harnessRawFiles(), present = true) => {
    const liveRow = contentEntityOf(stubs.live)
    const versionRow = contentEntityOf(stubs.version)
    // Per item: the live row, the row of the same version, and (only when both miss) the same-version re-read in the transaction.
    const findOnePairs: Array<readonly [typeof HarnessContentEntity, HarnessContentEntity | null]> = ITEMS.flatMap(
        () => [
            [HarnessContentEntity, liveRow] as const,
            [HarnessContentEntity, versionRow] as const,
            ...(versionRow === null ? [[HarnessContentEntity, null] as const] : []),
        ],
    )
    const em = mockEntityManager({
        findOne: findOnePairs,
        update: [HarnessContentEntity, { affected: 1 }],
        save: [HarnessContentEntity, new HarnessContentEntity()],
    })
    const transaction = fakeTransaction(em)
    const source = mock<HarnessSourceReader>()
    source.exists.mockResolvedValue(present)
    source.read.mockResolvedValue(files)
    const logger = mock<Logger>()
    const bus = mock<MessageBus>({ publish: jest.fn().mockResolvedValue(undefined) })
    const content = mock<ObjectStorageContent>()
    const buckets = holdContentIn(content, BUCKET)
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessImportService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: HARNESS_SOURCE, useValue: source },
            { provide: LOGGER, useValue: logger },
            { provide: BUS, useValue: bus },
            { provide: OBJECT_STORAGE_CONTENT, useValue: content },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessImportService), em, transaction, source, bus, buckets }
}

describe("HarnessImportService import", () => {
    it("stores every item of a valid tree as a new live version, the packs as tarballs", async () => {
        const { service, em, transaction } = await build()

        const reports = await service.import({ directory: "/c", ref: "a".repeat(40) })

        expect(reports.map((report) => `${report.kind}:${report.key}:${report.status}`)).toEqual(
            ITEMS.map((item) => `${item.kind}:${item.key}:created`),
        )
        const savedRows = em.save.mock.calls
            .map((call) => call[1])
            .filter((value): value is HarnessContentEntity => value instanceof HarnessContentEntity)
        expect(savedRows).toHaveLength(ITEMS.length)
        expect(transaction.commits).toBe(ITEMS.length)
        expect(savedRows.every((row) => row.status === "published")).toBe(true)
        const stored = savedRows.find((row) => row.kind === "build")
        expect(stored?.version).toBe("a".repeat(40))
        expect(Buffer.isBuffer(stored?.pack)).toBe(true)
        expect(stored?.packSha256).toMatch(/^[0-9a-f]{64}$/u)
        expect(JSON.stringify(stored?.content)).not.toContain("secret.e2e.ts")
    })

    it("leaves an item alone when its live version has the same hash", async () => {
        const firstHash = ITEMS[0]?.hash ?? ""
        const em = mockEntityManager({
            findOne: [
                [HarnessContentEntity, contentEntityOf({ contentHash: firstHash })],
                [HarnessContentEntity, null],
            ],
            update: [HarnessContentEntity, { affected: 1 }],
            save: [HarnessContentEntity, new HarnessContentEntity()],
        })
        fakeTransaction(em)
        const source = mock<HarnessSourceReader>()
        source.exists.mockResolvedValue(true)
        source.read.mockResolvedValue(harnessRawFiles())
        const moduleRef = await Test.createTestingModule({
            providers: [
                HarnessImportService,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
                { provide: HARNESS_SOURCE, useValue: source },
                { provide: LOGGER, useValue: mock<Logger>() },
            ],
        }).compile()
        const service = moduleRef.get(HarnessImportService)

        const reports = await service.import({ directory: "/c", ref: "r2" })

        expect(reports[0]?.status).toBe("unchanged")
        expect(em.save).toHaveBeenCalledTimes(ITEMS.length - 1)
    })
})

describe("HarnessImportService pack announcements", () => {
    const PACKED = ITEMS.filter((item) => ["build", "doctor-pack", "trap"].includes(item.kind) && item.packFiles !== null)

    it("stores each tarball and build record under its SHA-256 and announces only their claim checks", async () => {
        const { service, bus, buckets } = await build()

        await service.import({ directory: "/c", ref: "a".repeat(40) })

        expect(PACKED.length).toBeGreaterThan(0)
        const events = bus.publish.mock.calls.map((call) => call[0])
        expect(events.every((event) => event.topic === "learning.harness-pack-published")).toBe(true)
        const payloads = events.map((event) => HarnessPackPublishedEvent.parse(event.payload))
        expect(payloads.map((payload) => `${payload.kind}:${payload.key}`)).toEqual(
            PACKED.map((item) => `${item.kind}:${item.key}`),
        )
        const built = payloads.find((payload) => payload.kind === "build")
        expect(built?.version).toBe("a".repeat(40))
        const objects = buckets.get(BUCKET)
        expect(payloads.every((payload) => objects?.has(payload.pack.key) === true)).toBe(true)
        const record = objects?.get(built?.build?.key ?? "")
        expect(readJson(Buffer.from(record?.bytes ?? new Uint8Array()).toString("utf8"))).toMatchObject({
            kind: "read",
            value: { id: built?.key },
        })
        // A claim check is a few hundred bytes whatever the size of the tarball it names.
        expect(Math.max(...events.map((event) => JSON.stringify(event.payload).length))).toBeLessThan(1024)
    })

    it("announces an unchanged live item again so the career copy converges", async () => {
        const bus = mock<MessageBus>({ publish: jest.fn().mockResolvedValue(undefined) })
        const content = mock<ObjectStorageContent>()
        const buckets = holdContentIn(content, BUCKET)
        const first: HarnessStoreItem = { kind: "build", key: "shop", order: 0, hash: "h1", content: {}, packFiles: [] }
        const em = mockEntityManager({
            findOne: [
                [
                    HarnessContentEntity,
                    contentEntityOf({ contentHash: first.hash, version: "v0", pack: Buffer.from("t") }),
                ],
            ],
        })
        const transaction = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                HarnessImportService,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
                { provide: HARNESS_SOURCE, useValue: mock<HarnessSourceReader>() },
                { provide: LOGGER, useValue: mock<Logger>() },
                { provide: BUS, useValue: bus },
                { provide: OBJECT_STORAGE_CONTENT, useValue: content },
            ],
        }).compile()

        await expect(moduleRef.get(HarnessImportService).store(first, "v1")).resolves.toBe("unchanged")

        expect(transaction.commits).toBe(1)
        const [call] = bus.publish.mock.calls
        const announced = HarnessPackPublishedEvent.parse(call?.[0].payload)
        expect(announced).toMatchObject({ version: "v0", pack: { size: 1 } })
        expect(Buffer.from(buckets.get(BUCKET)?.get(announced.pack.key)?.bytes ?? new Uint8Array()).toString("utf8")).toBe("t")
        expect(call?.[2]).toBe("harness-pack:build:shop:h1")
    })
})

describe("HarnessImportService pack past the bus limit", () => {
    it("stores a tarball over 1 MiB in object storage and announces it in a message of a few hundred bytes", async () => {
        const { service, bus, buckets } = await build({ live: null, version: null })
        const text = randomBytes(3 * 1024 * 1024).toString("base64")
        const item: HarnessStoreItem = {
            kind: "trap",
            key: "big",
            order: 0,
            hash: "h-big",
            content: {},
            packFiles: [{ path: "noise.txt", text }],
        }

        await expect(service.store(item, "v1")).resolves.toBe("created")

        const [call] = bus.publish.mock.calls
        const wire = JSON.stringify(call?.[0].payload)
        expect(wire.length).toBeLessThan(1024)
        const announced = HarnessPackPublishedEvent.parse(call?.[0].payload)
        expect(announced.pack.size).toBeGreaterThan(1024 * 1024)
        expect(buckets.get(BUCKET)?.get(announced.pack.key)?.bytes.length).toBe(announced.pack.size)
    })
})

describe("HarnessImportService without object storage", () => {
    it("refuses to announce on a bus with nowhere to store the tarballs, before writing the item", async () => {
        const em = mockEntityManager({ findOne: [[HarnessContentEntity, null], [HarnessContentEntity, null]] })
        const transaction = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                HarnessImportService,
                { provide: CORE_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
                { provide: HARNESS_SOURCE, useValue: mock<HarnessSourceReader>() },
                { provide: LOGGER, useValue: mock<Logger>() },
                { provide: BUS, useValue: mock<MessageBus>() },
            ],
        }).compile()
        const item: HarnessStoreItem = { kind: "trap", key: "t", order: 0, hash: "h1", content: {}, packFiles: [] }

        await expect(moduleRef.get(HarnessImportService).store(item, "v1")).rejects.toMatchObject({
            code: HarnessErrorCode.ContentStoreMissing,
        })
        expect(transaction.commits).toBe(0)
    })
})

describe("HarnessImportService import refusals", () => {
    it("refuses other bytes under a stored version as HARNESS_VERSION_CONFLICT after reporting each item", async () => {
        const { service } = await build({ version: { contentHash: "different" } })

        await expect(service.import({ directory: "/c", ref: "r1" })).rejects.toMatchObject({
            code: HarnessErrorCode.VersionConflict,
        })
    })

    it("refuses a tree with findings before writing anything", async () => {
        const broken = harnessRawFiles().filter((file) => !file.path.endsWith("build/agent-cli/en.md"))
        const { service, em } = await build({}, broken)

        await expect(service.import({ directory: "/c", ref: "r1" })).rejects.toMatchObject({
            code: HarnessErrorCode.ContentInvalid,
        })

        expect(em.findOne).not.toHaveBeenCalled()
    })

    it("refuses a missing directory or ref", async () => {
        const absent = await build({}, harnessRawFiles(), false)
        const present = await build()

        await expect(absent.service.import({ directory: "/c", ref: "r1" })).rejects.toMatchObject({
            code: HarnessErrorCode.ImportRejected,
        })
        await expect(present.service.import({ directory: "/c", ref: "" })).rejects.toMatchObject({
            code: HarnessErrorCode.ImportRejected,
        })
    })
})

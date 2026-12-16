import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { harnessRawFiles } from "@tests/fixtures/builders/harness.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { isRecord } from "@modules/platform/primitives"
import { HarnessErrorCode } from "./errors/harness.error"
import { convertRawHarness } from "./harness-raw.policy"
import { HarnessImportService } from "./harness-import.service"
import { HARNESS_SOURCE, type HarnessSourceReader } from "./harness-source.port"
import { storeItemsOf } from "./harness-store.policy"
import { HarnessContentEntity } from "./persistence/entities/harness-content.entity"

const NOW = new Date("2026-11-17T03:00:00.000Z")
const ITEMS = storeItemsOf(convertRawHarness(harnessRawFiles()))

interface ContentHashStub {
    readonly contentHash: string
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
    const findOnePairs: Array<readonly [typeof HarnessContentEntity, HarnessContentEntity | null]> = ITEMS.flatMap(
        () => [
            [HarnessContentEntity, liveRow] as const,
            [HarnessContentEntity, versionRow] as const,
        ],
    )
    const em = mockEntityManager({
        findOne: findOnePairs,
        update: [HarnessContentEntity, { affected: 1 }],
    })
    fakeTransaction(em)
    const builders = queueQueryBuilders(
        em,
        ITEMS.map(() => ({ execute: { raw: [{ content_key: "x" }] } })),
    )
    const source = mock<HarnessSourceReader>()
    source.exists.mockResolvedValue(present)
    source.read.mockResolvedValue(files)
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessImportService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: HARNESS_SOURCE, useValue: source },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessImportService), em, builders, source }
}

describe("HarnessImportService import", () => {
    it("stores every item of a valid tree as a new live version, the packs as tarballs", async () => {
        const { service, builders } = await build()

        const reports = await service.import({ directory: "/c", ref: "a".repeat(40) })

        expect(reports.map((report) => `${report.kind}:${report.key}:${report.status}`)).toEqual(
            ITEMS.map((item) => `${item.kind}:${item.key}:created`),
        )
        const insertedValues = builders
            .map((qb) => qb.callsOf("values")[0]?.[0])
            .filter((value): value is Record<string, unknown> => isRecord(value))
        expect(insertedValues).toHaveLength(ITEMS.length)
        const stored = insertedValues.find((value) => value["kind"] === "build")
        expect(stored?.["version"]).toBe("a".repeat(40))
        expect(Buffer.isBuffer(stored?.["pack"])).toBe(true)
        expect(stored?.["packSha256"]).toMatch(/^[0-9a-f]{64}$/u)
        expect(JSON.stringify(stored?.["content"])).not.toContain("secret.e2e.ts")
    })

    it("leaves an item alone when its live version has the same hash", async () => {
        const firstHash = ITEMS[0]?.hash ?? ""
        const em = mockEntityManager({
            findOne: [
                [HarnessContentEntity, contentEntityOf({ contentHash: firstHash })],
                [HarnessContentEntity, null],
            ],
            update: [HarnessContentEntity, { affected: 1 }],
        })
        fakeTransaction(em)
        queueQueryBuilders(
            em,
            ITEMS.map(() => ({ execute: { raw: [{ content_key: "x" }] } })),
        )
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
        expect(em.createQueryBuilder).toHaveBeenCalledTimes(ITEMS.length - 1)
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

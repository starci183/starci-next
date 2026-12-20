import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { practiceFilesOf, practiceIntroFilesOf } from "@tests/fixtures/builders/practice.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { PracticeErrorCode } from "./errors/practice.error"
import { PracticePatternIntroEntity } from "./persistence/entities/practice-pattern-intro.entity"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { buildPracticeDraft } from "./practice-draft.policy"
import { PracticeImportService } from "./practice-import.service"
import { PRACTICE_SOURCE, type PracticeSourceReader } from "./practice-source.port"
import { PracticeLogEvent } from "./practice.log-events"
import type { PracticeSourceEntry, PracticeSourceFile } from "./practice.contracts"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const DIRECTORY = "coding-problems"
const REF = "abc1234"
const ENTRY: PracticeSourceEntry = { pattern: "arrays", slug: "sum-two" }
const OTHER: PracticeSourceEntry = { pattern: "strings", slug: "echo" }

interface BuildConfig {
    readonly heldHash?: string | null
    readonly inserted?: boolean
    readonly entries: ReadonlyArray<PracticeSourceEntry>
    readonly files: (entry: PracticeSourceEntry) => ReadonlyArray<PracticeSourceFile>
    readonly intros?: (pattern: string) => ReadonlyArray<PracticeSourceFile>
}

const build = async (config: BuildConfig) => {
    const heldHash = config.heldHash ?? null
    const held =
        heldHash === null ? null : Object.assign(new PracticeProblemVersionEntity(), { contentHash: heldHash })
    const em = mockEntityManager({
        findOne: [PracticeProblemVersionEntity, held],
        update: [PracticeProblemVersionEntity, { affected: 1, raw: [], generatedMaps: [] }],
        upsert: [PracticePatternIntroEntity, { identifiers: [], raw: [], generatedMaps: [] }],
    })
    const insertAnswer = { execute: { identifiers: config.inserted === false ? [] : [{ id: "v1" }] } }
    queueQueryBuilders(em, [insertAnswer, insertAnswer])
    const source = mock<PracticeSourceReader>()
    source.entries.mockResolvedValue(config.entries)
    source.read.mockImplementation((_directory, entry) => Promise.resolve(config.files(entry)))
    source.intros.mockImplementation((_directory, pattern) => Promise.resolve((config.intros ?? (() => []))(pattern)))
    const logger = mock<Logger>()
    const transaction = fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            PracticeImportService,
            { provide: CORE_ENTITY_MANAGER, useValue: transaction.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: PRACTICE_SOURCE, useValue: source },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(PracticeImportService), em, source, logger, transaction }
}

describe("PracticeImportService import", () => {
    it("stores a valid folder as the new live version, the tests and solutions in the row and only counts in the report", async () => {
        const files = practiceFilesOf()
        const { service, em, logger, transaction } = await build({ entries: [ENTRY], files: () => files })

        const reports = await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(reports).toEqual([
            { folder: "arrays/sum-two", pattern: "arrays", version: REF, status: "created", tests: 2, issues: [] },
        ])
        expect(em.update).toHaveBeenCalledWith(
            PracticeProblemVersionEntity,
            { problemId: "sum-two", status: "published" },
            { status: "superseded" },
        )
        expect(transaction.commits).toBe(1)
        expect(logger.info).toHaveBeenCalledWith(
            PracticeLogEvent.Imported,
            expect.objectContaining({ status: "created", issues: 0 }),
        )
    })

    it("leaves an identical version alone", async () => {
        const files = practiceFilesOf()
        const hash = buildPracticeDraft(ENTRY, files).draft?.contentHash ?? ""
        const { service, em, transaction } = await build({ heldHash: hash, entries: [ENTRY], files: () => files })

        const reports = await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(reports[0]?.status).toBe("unchanged")
        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(transaction.commits).toBe(0)
    })

    it("refuses other bytes under a stored version and writes nothing", async () => {
        const { service, em, transaction } = await build({
            heldHash: "other-bytes",
            entries: [ENTRY],
            files: () => practiceFilesOf(),
        })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toMatchObject({
            code: PracticeErrorCode.VersionImmutable,
            params: { folders: "arrays/sum-two" },
        })

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(transaction.commits).toBe(0)
    })
})

describe("PracticeImportService import of explanations and introductions", () => {
    it("stores the explanation of the solution of each locale next to the reference code", async () => {
        const { service, em } = await build({ entries: [ENTRY], files: () => practiceFilesOf({ explained: true }) })

        await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(em.createQueryBuilder).toHaveBeenCalled()
    })

    it("stores the introduction of a pattern in each locale it has a file for, once per pattern", async () => {
        const { service, em, source } = await build({
            entries: [ENTRY, { pattern: "arrays", slug: "other" }],
            files: () => practiceFilesOf(),
            intros: () => practiceIntroFilesOf({ en: "when to use it\n" }),
        })

        await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(source.intros).toHaveBeenCalledTimes(1)
        expect(em.upsert).toHaveBeenCalledWith(
            PracticePatternIntroEntity,
            { patternId: "arrays", locale: "en", intro: "when to use it", updatedAt: NOW },
            ["patternId", "locale"],
        )
    })

    it("stores no introduction for a pattern whose folder has none", async () => {
        const { service, em } = await build({ entries: [ENTRY], files: () => practiceFilesOf() })

        await service.import({ directory: DIRECTORY, ref: REF, only: "" })

        expect(em.upsert).not.toHaveBeenCalled()
    })
})

describe("PracticeImportService import of several folders", () => {
    it("tries every folder, then fails on the invalid one without touching the live version", async () => {
        const { service, em, logger } = await build({
            entries: [ENTRY, OTHER],
            files: (entry) =>
                entry === ENTRY ? practiceFilesOf() : practiceFilesOf({ pattern: "strings", omit: ["title"] }),
        })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toMatchObject({
            code: PracticeErrorCode.ContentInvalid,
            params: { folders: "strings/echo" },
        })

        expect(em.update).toHaveBeenCalledWith(
            PracticeProblemVersionEntity,
            { problemId: "sum-two", status: "published" },
            { status: "superseded" },
        )
        expect(logger.info).toHaveBeenCalledTimes(2)
    })

    it("names a refused folder before an invalid one", async () => {
        const { service } = await build({
            heldHash: "other-bytes",
            entries: [ENTRY, OTHER],
            files: (entry) =>
                entry === ENTRY ? practiceFilesOf() : practiceFilesOf({ pattern: "strings", omit: ["title"] }),
        })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toMatchObject({
            code: PracticeErrorCode.VersionImmutable,
        })
    })

    it("imports only the patterns named", async () => {
        const { service, source } = await build({ entries: [ENTRY, OTHER], files: () => practiceFilesOf() })

        const reports = await service.import({ directory: DIRECTORY, ref: REF, only: "arrays" })

        expect(reports.map((report) => report.pattern)).toEqual(["arrays"])
        expect(source.read).toHaveBeenCalledTimes(1)
    })

    it("refuses a pattern the directory does not hold", async () => {
        const { service } = await build({ entries: [ENTRY], files: () => practiceFilesOf() })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "arrays,nope" })).rejects.toMatchObject({
            code: PracticeErrorCode.ImportRejected,
            params: { patterns: "nope" },
        })
    })

    it("refuses a blank directory or ref before reading anything", async () => {
        const { service, source } = await build({ entries: [ENTRY], files: () => practiceFilesOf() })

        await expect(service.import({ directory: " ", ref: REF, only: "" })).rejects.toMatchObject({
            code: PracticeErrorCode.ImportRejected,
        })
        await expect(service.import({ directory: DIRECTORY, ref: "", only: "" })).rejects.toMatchObject({
            code: PracticeErrorCode.ImportRejected,
        })

        expect(source.entries).not.toHaveBeenCalled()
    })

    it("rolls back and refuses when the insert stored nothing", async () => {
        const { service, transaction } = await build({
            inserted: false,
            entries: [ENTRY],
            files: () => practiceFilesOf(),
        })

        await expect(service.import({ directory: DIRECTORY, ref: REF, only: "" })).rejects.toBeDefined()

        expect(transaction.rollbacks).toBe(1)
    })
})

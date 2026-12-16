import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticePatternIntroEntity } from "./persistence/entities/practice-pattern-intro.entity"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { buildPatternIntros, buildPracticeDraft } from "./practice-draft.policy"
import { InjectPracticeSource, type PracticeSourceReader } from "./practice-source.port"
import { PracticeLogEvent } from "./practice.log-events"
import type {
    ImportPracticeParams,
    PracticeDraft,
    PracticeImportReport,
    PracticeSourceEntry,
} from "./practice.contracts"

@Injectable()
/**
 * Imports the teacher's problem folders as immutable versions: each folder is read, parsed and validated before anything is
 * written; an identical version is left alone, other bytes under a stored version are refused, and a folder that fails never
 * touches the version that is live.
 */
export class PracticeImportService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectPracticeSource() private readonly source: PracticeSourceReader,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /**
     * Imports the problem folders of a directory under one version label and logs one report line per folder (counts and
     * status, never a test or a solution). Every folder is tried; afterwards a refused or invalid folder fails the call.
     */
    async import(params: ImportPracticeParams): Promise<ReadonlyArray<PracticeImportReport>> {
        if (params.directory.trim() === "" || params.ref.trim() === "")
            throw new PracticeError({ code: PracticeErrorCode.ImportRejected })
        const chosen = await this.choose(params)
        const reports: Array<PracticeImportReport> = []
        await eachInOrder(chosen, async (entry) => {
            const report = await this.importEntry(params, entry)
            this.logger.info(PracticeLogEvent.Imported, { ...report, issues: report.issues.length })
            reports.push(report)
        })
        await eachInOrder([...new Set(chosen.map((entry) => entry.pattern))], (pattern) =>
            this.importIntros(params.directory, pattern),
        )
        const failed = reports.filter((report) => report.status === "refused" || report.status === "invalid")
        if (failed.length > 0) throw this.failureOf(failed)
        return reports
    }

    /** Stores the introductions a pattern folder holds; a locale the folder has no file for keeps the introduction it had. */
    private async importIntros(directory: string, pattern: string): Promise<void> {
        const intros = buildPatternIntros(await this.source.intros(directory, pattern))
        const now = this.clock.now()
        await eachInOrder(Object.entries(intros), async (entry) => {
            await this.entityManager.upsert(
                PracticePatternIntroEntity,
                { patternId: pattern, locale: entry[0], intro: entry[1], updatedAt: now },
                ["patternId", "locale"],
            )
        })
    }

    /** The error for a run in which some folders were refused or invalid: the immutable version wins over invalid content. */
    private failureOf(failed: ReadonlyArray<PracticeImportReport>): PracticeError {
        const refused = failed.some((report) => report.status === "refused")
        const folders = failed.map((report) => report.folder).join(", ")
        const code = refused ? PracticeErrorCode.VersionImmutable : PracticeErrorCode.ContentInvalid
        return new PracticeError({ code, params: { folders } })
    }

    private async importEntry(params: ImportPracticeParams, entry: PracticeSourceEntry): Promise<PracticeImportReport> {
        const files = await this.source.read(params.directory, entry)
        const { draft, issues } = buildPracticeDraft(entry, files)
        const folder = `${entry.pattern}/${entry.slug}`
        const base = { folder, pattern: entry.pattern, version: params.ref }
        if (draft === null) return { ...base, status: "invalid", tests: 0, issues }
        const held = await this.entityManager.findOne(PracticeProblemVersionEntity, {
            where: { problemId: draft.id, version: params.ref },
            select: { contentHash: true },
        })
        const tests = draft.tests.length
        if (held?.contentHash === draft.contentHash) return { ...base, status: "unchanged", tests, issues: [] }
        if (held !== null) return { ...base, status: "refused", tests, issues: [] }
        await this.store(draft, params.ref)
        return { ...base, status: "created", tests, issues: [] }
    }

    /** The folders to import: all of them, or the patterns `only` names (an unknown pattern refuses the call). */
    private async choose(params: ImportPracticeParams): Promise<ReadonlyArray<PracticeSourceEntry>> {
        const present = await this.source.entries(params.directory)
        const wanted = params.only.split(",").filter((name) => name !== "")
        const missing = wanted.filter((name) => !present.some((entry) => entry.pattern === name))
        if (missing.length > 0)
            throw new PracticeError({
                code: PracticeErrorCode.ImportRejected,
                params: { patterns: missing.join(", ") },
            })
        const chosen = wanted.length === 0 ? present : present.filter((entry) => wanted.includes(entry.pattern))
        return chosen
    }

    private store(draft: PracticeDraft, version: string): Promise<void> {
        return this.entityManager.transaction(async (manager) => {
            await manager.update(
                PracticeProblemVersionEntity,
                { problemId: draft.id, status: "published" },
                { status: "superseded" },
            )
            const inserted = await manager
                .createQueryBuilder(PracticeProblemVersionEntity, "v")
                .insert()
                .values({
                    problemId: draft.id,
                    version,
                    contentHash: draft.contentHash,
                    status: "published",
                    patternId: draft.patternId,
                    orderIndex: draft.orderIndex,
                    difficulty: draft.difficulty,
                    tags: [...draft.tags],
                    timeLimitMs: draft.timeLimitMs,
                    memoryLimitKb: draft.memoryLimitKb,
                    titles: { vi: draft.content.vi.title, en: draft.content.en.title },
                    content: draft.content,
                    starterCodes: draft.starterCodes,
                    examples: [...draft.examples],
                    tests: [...draft.tests],
                    solutions: draft.solutions,
                    sourceHashes: draft.sourceHashes,
                    importedAt: this.clock.now(),
                    explanations: draft.explanations,
                })
                .orIgnore()
                .execute()
            if (inserted.identifiers.length === 0) throw new PracticeError({ code: PracticeErrorCode.VersionImmutable })
        })
    }
}

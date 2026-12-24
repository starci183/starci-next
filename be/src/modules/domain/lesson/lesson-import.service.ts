import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { LessonCatalogUpdatedEvent, type LessonRunnablePublishedPayload } from "@modules/events/learning"
import type { MessageBus } from "@modules/integrations/bus"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { LessonError, LessonErrorCode } from "./errors/lesson.error"
import { contentHashOf, buildLessonDraft, lessonIdOf } from "./lesson-draft.policy"
import { lessonCatalogFactOf } from "./lesson-catalog-fact.policy"
import { LessonRunnableService, type RunnableLesson } from "./lesson-runnable.service"
import { convertRawLesson, isRawLesson } from "./lesson-raw.policy"
import { InjectLessonSource, type LessonSourceReader } from "./lesson-source.port"
import { InjectLessonBus, InjectLessonTopicCatalog } from "./lesson.decorators"
import { joinPaths } from "./lesson-topic.policy"
import type { LessonTopicCatalog, LessonTopicRecord } from "./lesson-topic.contracts"
import { LessonLogEvent } from "./lesson.log-events"
import { LessonTopicEntity } from "./persistence/entities/lesson-topic.entity"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"
import { LESSON_LOCALES } from "./lesson.contracts"
import type { ImportLessonsParams, LessonDraft, LessonImportReport } from "./lesson-import.contracts"

/** The counts of one stored locale, which both locales share. */
interface Counts {
    readonly sections: number
    readonly activities: number
}

const countsOf = (draft: LessonDraft): Counts => {
    const { sections, retrieval } = draft.content.locales.vi
    return {
        sections: sections.length,
        activities:
            retrieval.length + sections.reduce((total, section) => total + (section.activities?.length ?? 0), 0),
    }
}

const byLocaleMap = (draft: LessonDraft, pick: "title" | "description"): Record<string, string> =>
    Object.fromEntries(LESSON_LOCALES.map((locale) => [locale, draft.content.locales[locale][pick]]))

const matchesFolder = (folder: string, name: string): boolean => folder === name || folder.endsWith(`/${name}`)

const runnableOf = (draft: LessonDraft, version: string): RunnableLesson => ({
    lessonId: draft.id,
    version,
    contentHash: draft.contentHash,
    content: draft.content,
})

@Injectable()
/**
 * Imports concept folders as immutable lesson versions: the whole folder is read, parsed and validated before anything is
 * written; an identical version is left alone, other bytes under a stored version are refused, and a folder that fails never
 * touches the version that is live.
 */
export class LessonImportService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLessonSource() private readonly source: LessonSourceReader,
        @InjectLessonTopicCatalog() private readonly catalog: LessonTopicCatalog,
        @InjectLogger() private readonly logger: Logger,
        private readonly runnables: LessonRunnableService,
        @Optional() @InjectLessonBus() private readonly bus?: MessageBus,
    ) {}

    /**
     * Imports the concept folders of a directory under one version label and logs one report line per folder (counts,
     * version and hashes, never an answer). Every folder is tried; afterwards a refused or invalid folder fails the call.
     */
    async import(params: ImportLessonsParams): Promise<ReadonlyArray<LessonImportReport>> {
        if (params.directory.trim() === "" || params.ref.trim() === "") {
            throw new LessonError({ code: LessonErrorCode.ImportRejected })
        }
        const present = await this.foldersOf(params.directory)
        const wanted = params.only.split(",").filter((name) => name !== "")
        const missing = wanted.filter((name) => !present.some((folder) => matchesFolder(folder, name)))
        if (missing.length > 0) {
            throw new LessonError({
                code: LessonErrorCode.ImportRejected,
                params: { folders: missing.join(", ") },
            })
        }
        const chosen =
            wanted.length === 0
                ? present
                : present.filter((folder) => wanted.some((name) => matchesFolder(folder, name)))
        const reports: Array<LessonImportReport> = []
        await eachInOrder(chosen, async (folder) => {
            const report = await this.importFolder(params, folder)
            this.logger.info(LessonLogEvent.Imported, { ...report })
            reports.push(report)
        })
        const refused = reports.filter((report) => report.status === "refused")
        const invalid = reports.filter((report) => report.status === "invalid")
        if (refused.length + invalid.length === 0) return reports
        const folders = reports
            .filter((report) => refused.includes(report) || invalid.includes(report))
            .map((report) => report.folder)
            .join(", ")
        const code = refused.length > 0 ? LessonErrorCode.VersionImmutable : LessonErrorCode.ContentInvalid
        throw new LessonError({ code, params: { folders } })
    }

    /**
     * The lesson folders of a directory: a concepts folder (`9-idempotency`, numbered) is one lesson; any other folder is a topic
     * of the topic-based format (`raw/essentials/<topic>/<lesson>`), answered as `<topic>/<lesson>` for each lesson in it.
     */
    private async foldersOf(directory: string): Promise<Array<string>> {
        const nested = await Promise.all(
            (await this.source.folders(directory)).map(async (folder) =>
                /^\d+-/u.test(folder)
                    ? [folder]
                    : (await this.source.folders(`${directory}/${folder}`)).map((lesson) => `${folder}/${lesson}`),
            ),
        )
        return nested.flat()
    }

    private async importFolder(params: ImportLessonsParams, folder: string): Promise<LessonImportReport> {
        const files = await this.source.read(params.directory, folder)
        const parts = folder.split("/")
        const topic = folder.includes("/") ? parts[0] : undefined
        const lesson = folder.includes("/") ? parts[1] : folder
        const { draft, issues } =
            topic !== undefined && lesson !== undefined && isRawLesson(files)
                ? convertRawLesson(
                      {
                          topic,
                          folder: lesson,
                          files,
                          topicFile: (await this.source.topicFile(params.directory, topic)) ?? null,
                      },
                      this.catalog,
                  )
                : buildLessonDraft(folder, files, this.catalog)
        const base = {
            folder,
            id: lessonIdOf(lesson ?? folder),
            version: params.ref,
            contentHash: contentHashOf(files),
            files: files.length,
        }
        if (draft === null) return { ...base, status: "invalid", sections: 0, activities: 0, issues }
        const counts = countsOf(draft)
        const held = await this.entityManager.findOne(LessonVersionEntity, {
            where: { lessonId: draft.id, version: params.ref },
        })
        if (held?.contentHash === draft.contentHash) {
            if (held.status === "published") await this.runnables.announceStored(runnableOf(draft, params.ref))
            if (held.sourceKey === draft.sourceKey) return { ...base, ...counts, status: "unchanged", issues: [] }
            await this.entityManager.update(
                LessonVersionEntity,
                { lessonId: draft.id, version: params.ref },
                { sourceKey: draft.sourceKey },
            )
            return { ...base, ...counts, status: "relinked", issues: [] }
        }
        if (held !== null) {
            const message = `version ${params.ref} is stored with hash ${held.contentHash}, the source has ${draft.contentHash}`
            return { ...base, ...counts, status: "refused", issues: [{ path: folder, field: "", message }] }
        }
        const paths = await Promise.all(
            draft.topicSource.modules.map((module) => this.source.modules(params.directory, module)),
        )
        const record: LessonTopicRecord = {
            topic: draft.topic,
            title: draft.topicSource.title,
            from: draft.topicSource.from,
            details: draft.topicSource.details ?? null,
            path: joinPaths(paths),
        }
        await this.store(draft, record, params.ref, await this.runnables.claimCheckOf(runnableOf(draft, params.ref)))
        return { ...base, ...counts, status: "created", issues: [] }
    }

    private store(
        draft: LessonDraft,
        record: LessonTopicRecord,
        version: string,
        runnable: LessonRunnablePublishedPayload | null,
    ): Promise<void> {
        return this.entityManager.transaction(async (manager) => {
            const now = this.clock.now()
            await manager.update(
                LessonVersionEntity,
                { lessonId: draft.id, status: "published" },
                { status: "superseded" },
            )
            const insertResult = await manager
                .createQueryBuilder(LessonVersionEntity, "v")
                .insert()
                .values({
                    lessonId: draft.id,
                    version,
                    contentHash: draft.contentHash,
                    status: "published",
                    category: draft.category,
                    difficulty: draft.difficulty,
                    minutesRead: draft.minutesRead,
                    implementation: draft.implementation,
                    sortIndex: draft.sortIndex,
                    titles: byLocaleMap(draft, "title"),
                    descriptions: byLocaleMap(draft, "description"),
                    sourceHashes: { ...draft.sourceHashes },
                    content: draft.content,
                    importedAt: now,
                    group: draft.group,
                    topic: draft.topic,
                    sourceKey: draft.sourceKey,
                })
                .orIgnore()
                .returning(["lesson_id"])
                .execute()
            const rawInserted = Array.isArray(insertResult.raw) ? insertResult.raw.length : 0
            if (insertResult.identifiers.length === 0 && rawInserted === 0)
                throw new LessonError({ code: LessonErrorCode.VersionImmutable })
            await manager.upsert(
                LessonTopicEntity,
                {
                    topic: record.topic,
                    title: record.title,
                    sourceNote: record.from,
                    description: record.details?.description ?? null,
                    prerequisites: record.details?.prerequisites ? [...record.details.prerequisites] : null,
                    related: record.details?.related ? [...record.details.related] : null,
                    path: [...record.path],
                    ref: version,
                    importedAt: now,
                },
                ["topic"],
            )
            if (this.bus !== undefined) {
                const event = LessonCatalogUpdatedEvent.create(
                    lessonCatalogFactOf({
                        lessonId: draft.id,
                        version,
                        topic: draft.topic,
                        category: draft.category,
                        difficulty: draft.difficulty,
                        implementation: draft.implementation,
                        content: draft.content,
                        importedAt: now,
                    }),
                    `lesson-catalog:${draft.id}:${version}`,
                )
                await this.bus.publish(event, manager, `lesson-import:${draft.id}:${version}`)
            }
            await this.runnables.announce(manager, runnableOf(draft, version), runnable)
        })
    }
}

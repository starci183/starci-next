import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { LessonRunnablePublishedEvent, type LessonRunnablePublishedPayload } from "@modules/events/learning"
import type { MessageBus } from "@modules/integrations/bus"
import { InjectObjectStorageContent, type ObjectStorageContent } from "@modules/integrations/object-storage"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { LessonError, LessonErrorCode } from "./errors/lesson.error"
import type { LessonContent } from "./lesson.contracts"
import { InjectLessonBus } from "./lesson.decorators"
import { lessonRunnableUploadOf } from "./lesson-runnable.policy"

/** The content type of a stored source tarball. */
const ARCHIVE_CONTENT_TYPE = "application/gzip"

/** The content type of a stored Essentials definition. */
const ESSENTIAL_CONTENT_TYPE = "application/json"

/** One stored lesson version whose runnable part is announced. */
export interface RunnableLesson {
    /** Id of the lesson. */
    readonly lessonId: string
    /** The content version (the commit) of the lesson. */
    readonly version: string
    /** The hash of the content, which the announcement is deduped on. */
    readonly contentHash: string
    /** The content as the lesson version stores it. */
    readonly content: LessonContent
}

@Injectable()
/** Tells the career database what a learner's machine downloads to run a lesson: the Essentials definition and the tarballs. */
export class LessonRunnableService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @Optional() @InjectLessonBus() private readonly bus?: MessageBus,
        @Optional() @InjectObjectStorageContent() private readonly contentStore?: ObjectStorageContent,
    ) {}

    /** Announces a stored live lesson in a transaction of its own; one that is not runnable opens none. Answers whether it announced. */
    async announceStored(lesson: RunnableLesson): Promise<boolean> {
        const runnable = await this.claimCheckOf(lesson)
        if (runnable === null) return false
        await this.entityManager.transaction((manager) => this.announce(manager, lesson, runnable))
        return true
    }

    /**
     * Stores the Essentials definition and the tarballs of a runnable lesson in the app's object storage under their SHA-256 and
     * answers the announcement that names them (the claim check, never the bytes); an app with no bus, or a lesson that is not
     * runnable, announces nothing (null). An app with a bus and no object storage is LESSON_CONTENT_STORE_MISSING.
     */
    async claimCheckOf(lesson: RunnableLesson): Promise<LessonRunnablePublishedPayload | null> {
        const upload = lessonRunnableUploadOf({
            lessonId: lesson.lessonId,
            version: lesson.version,
            essential: lesson.content.locales.vi.essential,
            sourceCode: lesson.content.sourceCode,
            bugsCode: lesson.content.bugsCode,
        })
        if (this.bus === undefined || upload === null) return null
        if (this.contentStore === undefined) throw new LessonError({ code: LessonErrorCode.ContentStoreMissing })
        const store = this.contentStore
        const archive = (bytes: Uint8Array | null) =>
            bytes === null ? Promise.resolve(null) : store.putContent(bytes, ARCHIVE_CONTENT_TYPE)
        const [essential, source, bugs] = await Promise.all([
            store.putContent(upload.essential, ESSENTIAL_CONTENT_TYPE),
            archive(upload.source),
            archive(upload.bugs),
        ])
        return { lessonId: upload.lessonId, version: upload.version, essential, source, bugs }
    }

    /**
     * Publishes `learning.lesson-runnable-published` in the transaction given, so the career database's copy that the relay runs is
     * filled once per content hash (the consumers dedupe on it); no announcement publishes nothing.
     */
    async announce(
        manager: EntityManager,
        lesson: RunnableLesson,
        runnable: LessonRunnablePublishedPayload | null,
    ): Promise<void> {
        if (this.bus === undefined || runnable === null) return
        const dedupeKey = `lesson-runnable:${lesson.lessonId}:${lesson.contentHash}`
        await this.bus.publish(LessonRunnablePublishedEvent.create(runnable, dedupeKey), manager, dedupeKey)
    }
}

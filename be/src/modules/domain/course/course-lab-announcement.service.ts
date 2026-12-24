import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CourseLabPublishedEvent, type CourseLabPublishedPayload } from "@modules/events/learning"
import { InjectObjectStorageContent, type ObjectStorageContent } from "@modules/integrations/object-storage"
import type { SeedFollowUp } from "@modules/integrations/seed"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { conceptGraphFreeLessonsOf, conceptGraphRecordCheckOf } from "./course-concept-graph-record.policy"
import { COURSE_CONCEPT_GRAPH_KEY } from "./course-concept-graph.contracts"
import { courseLabDraftOf, courseLabProjectOf, type CourseLabDraft } from "./course-lab-contract.policy"
import { courseLabFilesCheckOf } from "./course-lab-files-record.policy"
import { contentHashOf, courseLabCheckOf } from "./course-lab-record.policy"
import { courseRecordCheckOf } from "./course-record.policy"
import { CourseLogEvent } from "./course.log-events"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"
import { CourseCourseEntity } from "./persistence/entities/course-course.entity"
import { CourseLabAnnouncementEntity } from "./persistence/entities/course-lab-announcement.entity"
import { CourseLabFileEntity } from "./persistence/entities/course-lab-file.entity"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

const JSON_CONTENT_TYPE = "application/json"

/** One announcer at a time: the next one reads what this one committed. */
const ANNOUNCE_LOCK = "course-lab-announcements"

/** What one run announced. */
export interface CourseLabAnnouncementReport {
    /** Labs that are new or changed since they were last announced. */
    readonly announced: number
    /** Labs that are live no more. */
    readonly withdrawn: number
    /** Labs that are as they were last announced. */
    readonly unchanged: number
}

/** A live lab of a lesson of a course. */
interface LiveLab {
    readonly courseId: string
    readonly lessonId: string
    readonly isFree: boolean
    readonly draft: CourseLabDraft
}

const keyOf = (ids: Pick<LiveLab, "courseId" | "lessonId">): string => `${ids.courseId}/${ids.lessonId}`

@Injectable()
/**
 * Tells the other services which labs are live, as `learning.course-lab-published`: after every import of a seed standard and by
 * `cli course announce-labs`. It compares each lab with what it last announced, so a second run says nothing, and numbers each
 * announcement of a lab, so content that goes back to an earlier state is news again. The event is a claim check: the contract and the
 * files go to the app's object storage and the event names them.
 */
export class CourseLabAnnouncementService implements SeedFollowUp {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
        @InjectEventBus() private readonly bus: MessageBus,
        @InjectObjectStorageContent() private readonly contentStore: ObjectStorageContent,
    ) {}

    /** Announces what an import of a seed standard changed. */
    async afterImport(): Promise<void> {
        await this.announceAll()
    }

    /** Announces every lab that is new, changed or withdrawn since it was last announced, all in one transaction. */
    async announceAll(): Promise<CourseLabAnnouncementReport> {
        const report = await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, ANNOUNCE_LOCK)
            const rows = await manager.find(CourseLabAnnouncementEntity, { take: LIST_ROWS_MAX })
            const known = new Map(rows.map((row) => [keyOf(row), row]))
            const labs = await this.liveLabs(manager)
            const live = new Set(labs.map((lab) => keyOf(lab)))
            let announced = 0
            await eachInOrder(labs, async (lab) => {
                if (await this.announce(manager, lab, known.get(keyOf(lab)))) announced += 1
            })
            const gone = rows.filter((row) => row.contentHash !== null && !live.has(keyOf(row)))
            await eachInOrder(gone, (row) =>
                this.publish(manager, { ...row, revision: row.revision + 1, isFree: false, lab: null }, null),
            )
            return { announced, withdrawn: gone.length, unchanged: labs.length - announced }
        })
        this.logger.info(CourseLogEvent.LabsAnnounced, { ...report })
        return report
    }

    /** Stores the documents of a lab and announces it when it is not what was last announced; answers whether it was news. */
    private async announce(
        manager: EntityManager,
        lab: LiveLab,
        last: CourseLabAnnouncementEntity | undefined,
    ): Promise<boolean> {
        const { courseId, lessonId, isFree, draft } = lab
        const hash = contentHashOf({ isFree, ...draft })
        if (last?.contentHash === hash) return false
        const [contract, bugs, nestjs, hidden] = await Promise.all([
            this.stored(draft.contract),
            this.stored(draft.bugs),
            draft.nestjs.length === 0 ? Promise.resolve(null) : this.stored(draft.nestjs),
            this.stored(draft.hidden),
        ])
        const revision = (last?.revision ?? 0) + 1
        await this.publish(
            manager,
            { courseId, lessonId, revision, isFree, lab: { contract, bugs, nestjs, hidden } },
            hash,
        )
        return true
    }

    /** Remembers an announcement and writes its event, both in the transaction given. */
    private async publish(
        manager: EntityManager,
        payload: CourseLabPublishedPayload,
        hash: string | null,
    ): Promise<void> {
        const { courseId, lessonId, revision, isFree, lab } = payload
        await manager.save(
            CourseLabAnnouncementEntity,
            Object.assign(new CourseLabAnnouncementEntity(), {
                courseId,
                lessonId,
                revision,
                contentHash: hash,
                announcedAt: this.clock.now(),
            }),
        )
        const dedupeKey = `course-lab:${courseId}:${lessonId}:${revision}`
        const event = CourseLabPublishedEvent.create({ courseId, lessonId, revision, isFree, lab }, dedupeKey)
        await this.bus.publish(event, manager, dedupeKey)
    }

    private stored(document: unknown): ReturnType<ObjectStorageContent["putContent"]> {
        return this.contentStore.putContent(Buffer.from(JSON.stringify(document), "utf8"), JSON_CONTENT_TYPE)
    }

    /** Every lesson of a live course that has a live lab with fitting files. */
    private async liveLabs(manager: EntityManager): Promise<ReadonlyArray<LiveLab>> {
        const published = { where: { published: true }, take: LIST_ROWS_MAX }
        const courses = await manager.find(CourseCourseEntity, published)
        const labs = await manager.find(CourseLabEntity, published)
        const files = await manager.find(CourseLabFileEntity, published)
        const labOf = new Map(labs.map((row) => [row.lessonId, row.record]))
        const filesOf = new Map(files.map((row) => [row.lessonId, row.record]))
        const free = await this.freeLessons(manager)
        return courses.flatMap((row) => {
            const { courseId } = row
            const course = courseRecordCheckOf(courseId, row.record)
            return !course.ok
                ? []
                : course.record.lessons.flatMap(({ id: lessonId }) => {
                      const lab = courseLabCheckOf(lessonId, labOf.get(lessonId))
                      const held = courseLabFilesCheckOf(lessonId, filesOf.get(lessonId))
                      if (!lab.ok || !held.ok) return []
                      const draft = courseLabDraftOf(lab.record, held.record, courseLabProjectOf(courseId, lessonId))
                      return draft === null ? [] : [{ courseId, lessonId, isFree: free.has(lessonId), draft }]
                  })
        })
    }

    /** The lessons the live concept graph makes free; none when no graph is live or the stored one no longer reads. */
    private async freeLessons(manager: EntityManager): Promise<ReadonlySet<string>> {
        const row = await manager.findOne(CourseConceptGraphEntity, {
            where: { graphId: COURSE_CONCEPT_GRAPH_KEY, published: true },
        })
        const graph = conceptGraphRecordCheckOf(COURSE_CONCEPT_GRAPH_KEY, row?.record)
        return graph.ok ? conceptGraphFreeLessonsOf(graph.record) : new Set()
    }
}

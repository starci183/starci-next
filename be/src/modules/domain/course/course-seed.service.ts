import { Injectable } from "@nestjs/common"
import type { EntityManager, EntityTarget, FindOptionsWhere } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import type { SeedOutcome, SeedSet, StoreIdentity } from "@modules/integrations/seed"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import {
    courseRecordCheckOf,
    courseRecordHashOf,
    courseRecordVersionOf,
} from "./course-record.policy"
import { CourseCourseEntity } from "./persistence/entities/course-course.entity"

/** Judged versioned seed record: key, record object, content hash and version label. */
export interface JudgedSeedRecord {
    /** The identity the record is stored and looked up under, such as a course id. */
    readonly key: string
    /** The validated record object as the check returned it, ready to store. */
    readonly record: Record<string, unknown>
    /** The content hash of the record, compared with the stored hash to spot an unchanged re-seed. */
    readonly hash: string
    /** The version label derived from the hash, which a stored row must match to be the same version. */
    readonly version: string
}

/** Result of judging an incoming seed record. */
export type SeedJudgeResult =
    | { readonly ok: true; readonly judged: JudgedSeedRecord }
    | { readonly ok: false; readonly refusal: string }

/** Shape shared by all versioned course seed entities. */
export interface VersionedSeedEntity {
    /** The version label of this stored row, derived from its content hash. */
    version: string
    /** The hash of the stored record content, compared when a seed is applied again. */
    contentHash: string
    /** The stored record object as it was judged. */
    record: Record<string, unknown>
    /** Whether this row is the live version of its key; only one row per key is published. */
    published: boolean
    /** When the row was first written, taken from the service clock. */
    createdAt: Date
}

/** Generic check result shape accepted by `judgeVersionedRecord`. */
export type RecordCheckOutcome<R extends Record<string, unknown>> =
    | { readonly ok: true; readonly record: R }
    | { readonly ok: false; readonly refusal: string }

/** Builds a `SeedJudgeResult` from any record check, hash, version and key extractor. */
export const judgeVersionedRecord = <R extends Record<string, unknown>>(
    checked: RecordCheckOutcome<R>,
    hashOf: (record: R) => string,
    versionOf: (hash: string) => string,
    keyOf: (record: R) => string,
): SeedJudgeResult => {
    if (!checked.ok) return { ok: false, refusal: checked.refusal }
    const hash = hashOf(checked.record)
    return {
        ok: true,
        judged: { key: keyOf(checked.record), record: checked.record, hash, version: versionOf(hash) },
    }
}

/** Base class for versioned course seed sets stored as immutable rows with a single published flag per key. */
export abstract class CourseVersionedSeedService<E extends VersionedSeedEntity> implements SeedSet {
    /** The seed set name this service registers under, such as essentials-courses. */
    abstract readonly set: string
    protected abstract readonly entity: EntityTarget<E>
    protected abstract readonly immutableCode: string

    constructor(
        @InjectEntityManagerOf("core") protected readonly entityManager: EntityManager,
        @InjectClock() protected readonly clock: Clock,
    ) {}

    protected abstract judge(key: string, value: unknown): SeedJudgeResult
    protected abstract keyOf(row: E): string
    protected abstract wherePublished(): FindOptionsWhere<E>
    protected abstract wherePublishedKey(key: string): FindOptionsWhere<E>
    protected abstract whereKeyVersion(key: string, version: string): FindOptionsWhere<E>
    protected abstract buildEntity(judged: JudgedSeedRecord, now: Date): E

    /** What the record would do: create, add/switch a version, or nothing. */
    async plan(key: string, value: unknown): Promise<SeedOutcome> {
        const result = this.judge(key, value)
        if (!result.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        const { judged } = result
        const live = await this.entityManager.findOne(this.entity, { where: this.wherePublishedKey(judged.key) })
        if (live === null) {
            const held = await this.entityManager.findOne(this.entity, {
                where: this.whereKeyVersion(judged.key, judged.version),
            })
            return held === null ? "created" : "updated"
        }
        return live.contentHash === judged.hash ? "unchanged" : "updated"
    }

    /** Stores the record as the live version and answers what it did. */
    async apply(key: string, value: unknown): Promise<SeedOutcome> {
        const result = this.judge(key, value)
        if (!result.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        const { judged } = result
        const outcome = await this.plan(key, value)
        if (outcome === "unchanged") return outcome
        const held = await this.entityManager.findOne(this.entity, {
            where: this.whereKeyVersion(judged.key, judged.version),
        })
        if (held !== null && held.contentHash !== judged.hash) {
            throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
        }
        await this.entityManager.transaction(async (manager) => {
            const liveRows = await manager.find(this.entity, {
                where: this.wherePublishedKey(judged.key),
                take: LIST_ROWS_MAX,
            })
            await Promise.all(
                liveRows.map((row) => {
                    row.published = false
                    return manager.save(this.entity, row)
                }),
            )
            if (held !== null) {
                held.published = true
                await manager.save(this.entity, held)
                return
            }
            await manager.save(this.entity, this.buildEntity(judged, this.clock.now()))
        })
        return outcome
    }

    /** The keys that have a live record, sorted. */
    async keys(): Promise<ReadonlyArray<string>> {
        const rows = await this.entityManager.find(this.entity, {
            where: this.wherePublished(),
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => this.keyOf(row)).sort((a, b) => a.localeCompare(b))
    }

    /** The key is the identity when live, else null. */
    async identityOf(key: string): Promise<StoreIdentity> {
        const live = await this.entityManager.findOne(this.entity, { where: this.wherePublishedKey(key) })
        return live === null ? null : key
    }
}

@Injectable()
/** The `essentials-courses` set of a seed standard: one course record per course, keyed by the course id. */
export class CourseSeedSet extends CourseVersionedSeedService<CourseCourseEntity> implements SeedSet {
    readonly set = "essentials-courses"
    protected readonly entity: EntityTarget<CourseCourseEntity> = CourseCourseEntity
    protected readonly immutableCode = "COURSE_VERSION_IMMUTABLE"

    constructor(@InjectEntityManagerOf("core") entityManager: EntityManager, @InjectClock() clock: Clock) {
        super(entityManager, clock)
    }

    protected judge(key: string, value: unknown): SeedJudgeResult {
        return judgeVersionedRecord(
            courseRecordCheckOf(key, value),
            courseRecordHashOf,
            courseRecordVersionOf,
            (record) => record.id,
        )
    }

    protected keyOf(row: CourseCourseEntity): string {
        return row.courseId
    }

    protected wherePublished(): FindOptionsWhere<CourseCourseEntity> {
        return { published: true }
    }

    protected wherePublishedKey(key: string): FindOptionsWhere<CourseCourseEntity> {
        return { courseId: key, published: true }
    }

    protected whereKeyVersion(key: string, version: string): FindOptionsWhere<CourseCourseEntity> {
        return { courseId: key, version }
    }

    protected buildEntity(judged: JudgedSeedRecord, now: Date): CourseCourseEntity {
        return Object.assign(new CourseCourseEntity(), {
            courseId: judged.key,
            version: judged.version,
            contentHash: judged.hash,
            record: judged.record,
            published: true,
            createdAt: now,
        })
    }
}

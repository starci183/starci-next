import { Injectable } from "@nestjs/common"
import type { EntityManager, EntityTarget, FindOptionsWhere } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import type { SeedSet } from "@modules/integrations/seed"
import { courseLabCheckOf, courseLabHashOf, courseLabVersionOf } from "./course-lab-record.policy"
import {
    CourseVersionedSeedService,
    judgeVersionedRecord,
    type JudgedSeedRecord,
    type SeedJudgeResult,
} from "./course-seed.service"
import { CourseLabEntity } from "./persistence/entities/course-lab.entity"

@Injectable()
/** The `essentials-labs` set of a seed standard: one lab@2 record per lesson, keyed by the lesson id. */
export class CourseLabSeedSet extends CourseVersionedSeedService<CourseLabEntity> implements SeedSet {
    readonly set = "essentials-labs"
    protected readonly entity: EntityTarget<CourseLabEntity> = CourseLabEntity
    protected readonly immutableCode = "COURSE_LAB_VERSION_IMMUTABLE"

    constructor(@InjectEntityManagerOf("core") entityManager: EntityManager, @InjectClock() clock: Clock) {
        super(entityManager, clock)
    }

    protected judge(key: string, value: unknown): SeedJudgeResult {
        return judgeVersionedRecord(
            courseLabCheckOf(key, value),
            courseLabHashOf,
            courseLabVersionOf,
            (record) => record.lessonId,
        )
    }

    protected keyOf(row: CourseLabEntity): string {
        return row.lessonId
    }

    protected wherePublished(): FindOptionsWhere<CourseLabEntity> {
        return { published: true }
    }

    protected wherePublishedKey(key: string): FindOptionsWhere<CourseLabEntity> {
        return { lessonId: key, published: true }
    }

    protected whereKeyVersion(key: string, version: string): FindOptionsWhere<CourseLabEntity> {
        return { lessonId: key, version }
    }

    protected buildEntity(judged: JudgedSeedRecord, now: Date): CourseLabEntity {
        return Object.assign(new CourseLabEntity(), {
            lessonId: judged.key,
            version: judged.version,
            contentHash: judged.hash,
            record: judged.record,
            published: true,
            createdAt: now,
        })
    }
}

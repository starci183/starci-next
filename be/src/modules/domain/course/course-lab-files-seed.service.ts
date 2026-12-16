import { Injectable } from "@nestjs/common"
import type { EntityManager, EntityTarget, FindOptionsWhere } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import type { SeedSet } from "@modules/integrations/seed"
import { courseLabFilesCheckOf, courseLabFilesHashOf } from "./course-lab-files-record.policy"
import { courseLabVersionOf } from "./course-lab-record.policy"
import {
    CourseVersionedSeedService,
    judgeVersionedRecord,
    type JudgedSeedRecord,
    type SeedJudgeResult,
} from "./course-seed.service"
import { CourseLabFileEntity } from "./persistence/entities/course-lab-file.entity"

@Injectable()
/** The `essentials-lab-files` set of a seed standard: one record per lesson, keyed by the lesson id. */
export class CourseLabFilesSeedSet extends CourseVersionedSeedService<CourseLabFileEntity> implements SeedSet {
    readonly set = "essentials-lab-files"
    protected readonly entity: EntityTarget<CourseLabFileEntity> = CourseLabFileEntity
    protected readonly immutableCode = "COURSE_LAB_FILES_VERSION_IMMUTABLE"

    constructor(@InjectEntityManagerOf("core") entityManager: EntityManager, @InjectClock() clock: Clock) {
        super(entityManager, clock)
    }

    protected judge(key: string, value: unknown): SeedJudgeResult {
        return judgeVersionedRecord(
            courseLabFilesCheckOf(key, value),
            courseLabFilesHashOf,
            courseLabVersionOf,
            (record) => record.lessonId,
        )
    }

    protected keyOf(row: CourseLabFileEntity): string {
        return row.lessonId
    }

    protected wherePublished(): FindOptionsWhere<CourseLabFileEntity> {
        return { published: true }
    }

    protected wherePublishedKey(key: string): FindOptionsWhere<CourseLabFileEntity> {
        return { lessonId: key, published: true }
    }

    protected whereKeyVersion(key: string, version: string): FindOptionsWhere<CourseLabFileEntity> {
        return { lessonId: key, version }
    }

    protected buildEntity(judged: JudgedSeedRecord, now: Date): CourseLabFileEntity {
        return Object.assign(new CourseLabFileEntity(), {
            lessonId: judged.key,
            version: judged.version,
            contentHash: judged.hash,
            record: judged.record,
            published: true,
            createdAt: now,
        })
    }
}

import { Injectable } from "@nestjs/common"
import type { EntityManager, EntityTarget, FindOptionsWhere } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import type { SeedSet } from "@modules/integrations/seed"
import {
    conceptGraphRecordCheckOf,
    conceptGraphRecordHashOf,
    conceptGraphRecordVersionOf,
} from "./course-concept-graph-record.policy"
import { COURSE_CONCEPT_GRAPH_KEY } from "./course-concept-graph.contracts"
import {
    CourseVersionedSeedService,
    judgeVersionedRecord,
    type JudgedSeedRecord,
    type SeedJudgeResult,
} from "./course-seed.service"
import { CourseConceptGraphEntity } from "./persistence/entities/course-concept-graph.entity"

@Injectable()
/** The `essentials-concept-graph` set of a seed standard: one record, key `essentials`. */
export class CourseConceptGraphSeedSet extends CourseVersionedSeedService<CourseConceptGraphEntity> implements SeedSet {
    readonly set = "essentials-concept-graph"
    protected readonly entity: EntityTarget<CourseConceptGraphEntity> = CourseConceptGraphEntity
    protected readonly immutableCode = "COURSE_VERSION_IMMUTABLE"

    constructor(@InjectEntityManagerOf("core") entityManager: EntityManager, @InjectClock() clock: Clock) {
        super(entityManager, clock)
    }

    protected judge(key: string, value: unknown): SeedJudgeResult {
        return judgeVersionedRecord(
            conceptGraphRecordCheckOf(key, value),
            conceptGraphRecordHashOf,
            conceptGraphRecordVersionOf,
            () => COURSE_CONCEPT_GRAPH_KEY,
        )
    }

    protected keyOf(row: CourseConceptGraphEntity): string {
        return row.graphId
    }

    protected wherePublished(): FindOptionsWhere<CourseConceptGraphEntity> {
        return { published: true }
    }

    protected wherePublishedKey(key: string): FindOptionsWhere<CourseConceptGraphEntity> {
        return { graphId: key, published: true }
    }

    protected whereKeyVersion(key: string, version: string): FindOptionsWhere<CourseConceptGraphEntity> {
        return { graphId: key, version }
    }

    protected buildEntity(judged: JudgedSeedRecord, now: Date): CourseConceptGraphEntity {
        return Object.assign(new CourseConceptGraphEntity(), {
            graphId: judged.key,
            version: judged.version,
            contentHash: judged.hash,
            record: judged.record,
            published: true,
            createdAt: now,
        })
    }
}

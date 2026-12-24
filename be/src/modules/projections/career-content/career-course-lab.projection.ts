import { Injectable } from "@nestjs/common"
import { IsNull, Not, type EntityManager } from "typeorm"
import type { RelayLabContractPort, RelayLabCut } from "@modules/domain/relay"
import type { CourseLabPublishedPayload } from "@modules/events/learning"
import {
    InjectObjectStorageContent,
    type ObjectStorageContent,
    type StoredContentRef,
} from "@modules/integrations/object-storage"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf } from "@modules/platform/database"
import { archiveRefOf, recordOrNull } from "./career-content.policy"
import type { RecomputeCareerContentParams } from "./career-content.projection"
import type { CareerLabFile, CareerLabHiddenFile, MaybeCareerLabContract } from "./career-course-lab.contracts"
import { hiddenFilesIn, isRelayLabContract, labFilesIn } from "./career-course-lab.policy"
import { CareerCourseLabProjectionEntity } from "./career-course-lab.projection-entity"

@Injectable()
/**
 * The `career` database's own copy of the live labs, the sole writer of `career.career_course_labs`: the career-worker writes it from
 * `learning.course-lab-published`, and the relay reads it as its lab contract, so `career` never asks the core database. The contract is
 * read once from the app's object storage into the row; the files stay there and are read, checked against their SHA-256, when a device
 * is handed them. The hidden files are read for the grading manifest of a submission and for nothing else.
 */
export class CareerCourseLabProjection implements RelayLabContractPort {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectObjectStorageContent() private readonly contentStore: ObjectStorageContent,
    ) {}

    /** Writes a newer announcement of a lab; the same one again, or an older one that arrives late, changes nothing. */
    async recomputeCourseLab(params: RecomputeCareerContentParams<CourseLabPublishedPayload>): Promise<void> {
        const { courseId, lessonId, revision, isFree, lab } = params.payload
        const contract = lab === null ? null : recordOrNull(await this.contentStore.requireJsonContent(lab.contract))
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `career-course-lab:${courseId}:${lessonId}`)
            const held = await manager.findOne(CareerCourseLabProjectionEntity, { where: { courseId, lessonId } })
            if (held !== null && held.revision >= revision) return
            const row = Object.assign(new CareerCourseLabProjectionEntity(), {
                courseId,
                lessonId,
                revision,
                isFree,
                contract,
                bugsKey: lab?.bugs.key ?? null,
                bugsSha256: lab?.bugs.sha256 ?? null,
                bugsSize: lab?.bugs.size ?? null,
                nestjsKey: lab?.nestjs?.key ?? null,
                nestjsSha256: lab?.nestjs?.sha256 ?? null,
                nestjsSize: lab?.nestjs?.size ?? null,
                hiddenKey: lab?.hidden.key ?? null,
                hiddenSha256: lab?.hidden.sha256 ?? null,
                hiddenSize: lab?.hidden.size ?? null,
                sourceEventId: params.sourceEventId,
                updatedAt: this.clock.now(),
            })
            await manager.save(CareerCourseLabProjectionEntity, row)
        })
    }

    /** The contract of a live lab, or null when the lesson of the course has none. */
    async getContract(courseId: string, lessonId: string): Promise<MaybeCareerLabContract> {
        const contract = (await this.rowOf(courseId, lessonId))?.contract
        return isRelayLabContract(contract) ? contract : null
    }

    /** The files of one cut; the standard ships no solution cut, so that one is empty. */
    async getLabFiles(courseId: string, lessonId: string, cut: RelayLabCut): Promise<ReadonlyArray<CareerLabFile>> {
        if (cut === "solution") return []
        const row = await this.rowOf(courseId, lessonId)
        if (row === null) return []
        const ref =
            cut === "bugs"
                ? archiveRefOf(row.bugsKey, row.bugsSha256, row.bugsSize)
                : archiveRefOf(row.nestjsKey, row.nestjsSha256, row.nestjsSize)
        return labFilesIn(await this.documentOf(ref))
    }

    /** The hidden grading files, for the grading manifest of a submission. */
    async getHiddenFiles(courseId: string, lessonId: string): Promise<ReadonlyArray<CareerLabHiddenFile>> {
        const row = await this.rowOf(courseId, lessonId)
        return row === null
            ? []
            : hiddenFilesIn(await this.documentOf(archiveRefOf(row.hiddenKey, row.hiddenSha256, row.hiddenSize)))
    }

    /** The ids of the hidden tests: the cells of the grader. */
    async getHiddenTestIds(courseId: string, lessonId: string): Promise<ReadonlyArray<string>> {
        return (await this.getContract(courseId, lessonId))?.grading?.scenarios ?? []
    }

    /** True when the lesson has a live lab that needs no Premium. */
    async getIsFreeLesson(lessonId: string): Promise<boolean> {
        const count = await this.entityManager.count(CareerCourseLabProjectionEntity, {
            where: { lessonId, isFree: true, contract: Not(IsNull()) },
        })
        return count > 0
    }

    private rowOf(courseId: string, lessonId: string): Promise<CareerCourseLabProjectionEntity | null> {
        return this.entityManager.findOne(CareerCourseLabProjectionEntity, { where: { courseId, lessonId } })
    }

    private async documentOf(ref: StoredContentRef | null): Promise<unknown> {
        return ref === null ? null : this.contentStore.requireJsonContent(ref)
    }
}

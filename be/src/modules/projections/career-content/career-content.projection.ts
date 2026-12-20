import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type {
    MaybeRelayHarnessPack,
    MaybeRelayHarnessPackHead,
    MaybeRelayLessonSourcePack,
    MaybeRelayRunnableLesson,
    RelayHarnessBuild,
    RelayHarnessPackKind,
    RelayHarnessReaderPort,
    RelayLessonContentPort,
} from "@modules/domain/relay"
import type { HarnessPackPublishedPayload, LessonRunnablePublishedPayload } from "@modules/events/learning"
import { InjectObjectStorageContent, type ObjectStorageContent, type StoredContentRef } from "@modules/integrations/object-storage"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { archiveHeadOf, archiveRefOf, isRelayHarnessBuild, isRelayLessonEssential, recordOrNull } from "./career-content.policy"
import { CareerHarnessPackProjectionEntity } from "./career-harness-pack.projection-entity"
import { CareerLessonRunnableProjectionEntity } from "./career-lesson-runnable.projection-entity"

/** One `learning.*-published` event as the projection writes it: its payload and the id of the event. */
export interface RecomputeCareerContentParams<TPayload> {
    /** The payload of the event. */
    readonly payload: TPayload
    /** Id of the event that carries it. */
    readonly sourceEventId: string
}

@Injectable()
/**
 * The `career` database's own copy of the learning content a paired device runs, the sole writer of `career.career_harness_packs`
 * and `career.career_lesson_runnables`: the career-worker writes them from `learning.harness-pack-published` and
 * `learning.lesson-runnable-published`, and the relay reads them as its harness reader and lesson content, so `career` never asks
 * the core database. The events are claim checks: the JSON documents are read once from the app's object storage into the rows,
 * and the tarballs stay there, read by their SHA-256 and checked against it when a device downloads one.
 */
export class CareerContentProjection implements RelayHarnessReaderPort, RelayLessonContentPort {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectObjectStorageContent() private readonly contentStore: ObjectStorageContent,
    ) {}

    /** Writes the claim check of a harness item's tarball and its build record; replaying the same event writes the same row. */
    async recomputeHarnessPack(params: RecomputeCareerContentParams<HarnessPackPublishedPayload>): Promise<void> {
        const { pack, build } = params.payload
        const row = Object.assign(new CareerHarnessPackProjectionEntity(), {
            kind: params.payload.kind,
            contentKey: params.payload.key,
            version: params.payload.version,
            packKey: pack.key,
            packSha256: pack.sha256,
            packSize: pack.size,
            build: build === null ? null : recordOrNull(await this.contentStore.requireJsonContent(build)),
            sourceEventId: params.sourceEventId,
            updatedAt: this.clock.now(),
        })
        await this.entityManager.save(CareerHarnessPackProjectionEntity, row)
    }

    /** Writes the Essentials definition of a lesson and the claim checks of its tarballs; replaying the same event writes the same row. */
    async recomputeLessonRunnable(params: RecomputeCareerContentParams<LessonRunnablePublishedPayload>): Promise<void> {
        const { essential, source, bugs } = params.payload
        const row = Object.assign(new CareerLessonRunnableProjectionEntity(), {
            lessonId: params.payload.lessonId,
            version: params.payload.version,
            essential: recordOrNull(await this.contentStore.requireJsonContent(essential)),
            sourceKey: source?.key ?? null,
            sourceSha256: source?.sha256 ?? null,
            sourceSize: source?.size ?? null,
            bugsKey: bugs?.key ?? null,
            bugsSha256: bugs?.sha256 ?? null,
            bugsSize: bugs?.size ?? null,
            sourceEventId: params.sourceEventId,
            updatedAt: this.clock.now(),
        })
        await this.entityManager.save(CareerLessonRunnableProjectionEntity, row)
    }

    /** The stored builds in key order; a record of another shape is left out. */
    async getStoredBuilds(): Promise<ReadonlyArray<RelayHarnessBuild>> {
        const rows = await this.entityManager.find(CareerHarnessPackProjectionEntity, {
            select: { build: true },
            where: { kind: "build" },
            order: { contentKey: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.flatMap((row) => (isRelayHarnessBuild(row.build) ? [row.build] : []))
    }

    /** The digest, commit and size of one harness tarball, or null when none is stored; its bytes are not read. */
    async getPackHead(kind: RelayHarnessPackKind, key: string): Promise<MaybeRelayHarnessPackHead> {
        const row = await this.packRow(kind, key)
        return row === null ? null : { sha256: row.packSha256, commit: row.version, size: row.packSize }
    }

    /** The bytes of one harness tarball from object storage, checked against its SHA-256, or null when none is stored. */
    async getPack(kind: RelayHarnessPackKind, key: string): Promise<MaybeRelayHarnessPack> {
        const row = await this.packRow(kind, key)
        if (row === null) return null
        const content = await this.contentStore.getContent({ key: row.packKey, sha256: row.packSha256, size: row.packSize })
        return content === null ? null : { sha256: row.packSha256, commit: row.version, content }
    }

    /** The runnable snapshot of a lesson, or null when none is stored or its definition is not one the relay runs. */
    async getRunnable(lessonId: string): Promise<MaybeRelayRunnableLesson> {
        const row = await this.entityManager.findOne(CareerLessonRunnableProjectionEntity, { where: { lessonId } })
        if (row === null || !isRelayLessonEssential(row.essential)) return null
        return {
            version: row.version,
            essential: row.essential,
            source: archiveHeadOf(archiveRefOf(row.sourceKey, row.sourceSha256, row.sourceSize)),
            bugs: archiveHeadOf(archiveRefOf(row.bugsKey, row.bugsSha256, row.bugsSize)),
        }
    }

    /** The `source/` tarball of a lesson from object storage, checked against its SHA-256, or null when none is stored. */
    async getSourceArchive(lessonId: string): Promise<MaybeRelayLessonSourcePack> {
        const row = await this.lessonRow(lessonId)
        return row === null ? null : this.archive(lessonId, row.version, archiveRefOf(row.sourceKey, row.sourceSha256, row.sourceSize))
    }

    /** The bug-pack tarball of a lesson from object storage, checked against its SHA-256, or null when none is stored. */
    async getBugsArchive(lessonId: string): Promise<MaybeRelayLessonSourcePack> {
        const row = await this.lessonRow(lessonId)
        return row === null ? null : this.archive(lessonId, row.version, archiveRefOf(row.bugsKey, row.bugsSha256, row.bugsSize))
    }

    private packRow(kind: RelayHarnessPackKind, key: string): Promise<CareerHarnessPackProjectionEntity | null> {
        return this.entityManager.findOne(CareerHarnessPackProjectionEntity, { where: { kind, contentKey: key } })
    }

    private lessonRow(lessonId: string): Promise<CareerLessonRunnableProjectionEntity | null> {
        return this.entityManager.findOne(CareerLessonRunnableProjectionEntity, {
            select: { version: true, sourceKey: true, sourceSha256: true, sourceSize: true, bugsKey: true, bugsSha256: true, bugsSize: true },
            where: { lessonId },
        })
    }

    private async archive(lessonId: string, version: string, ref: StoredContentRef | null): Promise<MaybeRelayLessonSourcePack> {
        if (ref === null) return null
        const content = await this.contentStore.getContent(ref)
        return content === null ? null : { lessonId, commit: version, sha256: ref.sha256, content: Buffer.from(content) }
    }
}

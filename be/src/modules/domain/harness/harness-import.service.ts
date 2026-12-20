import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { sourceArchiveOf } from "@modules/domain/lesson"
import { HarnessPackPublishedEvent, type HarnessPackPublishedPayload } from "@modules/events/learning"
import { InjectObjectStorageContent, type ObjectStorageContent } from "@modules/integrations/object-storage"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { HarnessError, HarnessErrorCode } from "./errors/harness.error"
import type { HarnessImportReport, ImportHarnessParams } from "./harness.contracts"
import { HarnessLogEvent } from "./harness.log-events"
import { convertRawHarness } from "./harness-raw.policy"
import { InjectHarnessSource, type HarnessSourceReader } from "./harness-source.port"
import { harnessPackUploadOf, type HarnessPackRow } from "./harness-pack.policy"
import { storeItemsOf, type HarnessStoreItem } from "./harness-store.policy"
import { HarnessContentEntity } from "./persistence/entities/harness-content.entity"

/** The content type of a stored harness tarball. */
const PACK_CONTENT_TYPE = "application/gzip"

/** The content type of a stored build record. */
const BUILD_CONTENT_TYPE = "application/json"

@Injectable()
/**
 * Imports the `raw/harness` tree of a content checkout as immutable versions: the whole tree is converted and validated before
 * anything is written; an item whose live version has the same hash is left alone, other bytes under a stored version are refused,
 * and a tree with findings never touches what is live. It is the importer of the current content path (`cli content sync`) and
 * the seed adapter calls the same converter. Each live item that ships a tarball (a build, a doctor pack, a trap) is announced as
 * `learning.harness-pack-published` in the transaction that stores it, and announced again when an import finds it unchanged, so
 * the career database's copy that the relay serves converges. The announcement is a claim check: the tarball and the build record
 * are stored first in the app's object storage under their SHA-256, and the event names them, never their bytes; so
 * the career database's copy that the relay serves is filled once per content hash (the consumers dedupe on it).
 */
export class HarnessImportService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectHarnessSource() private readonly source: HarnessSourceReader,
        @InjectLogger() private readonly logger: Logger,
        @Optional() @InjectEventBus() private readonly bus?: MessageBus,
        @Optional() @InjectObjectStorageContent() private readonly contentStore?: ObjectStorageContent,
    ) {}

    /** Whether the checkout holds a raw harness tree. */
    has(directory: string): Promise<boolean> {
        return this.source.exists(directory)
    }

    /** The content hash of the live item for a kind and key, or null when none is published. */
    async publishedContentHash(kind: string, key: string): Promise<string | null> {
        const live = await this.entityManager.findOne(HarnessContentEntity, {
            select: { contentHash: true },
            where: { kind, contentKey: key, status: "published" },
        })
        return live?.contentHash ?? null
    }

    /** The keys of the live items of a kind in byte order. */
    async publishedKeys(kind: string): Promise<ReadonlyArray<string>> {
        const rows = await this.entityManager.find(HarnessContentEntity, {
            select: { contentKey: true },
            where: { kind, status: "published" },
            order: { contentKey: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => row.contentKey)
    }

    /** Imports the tree under one version label and logs one line per item (kind, key, status); any finding or conflict fails the call. */
    async import(params: ImportHarnessParams): Promise<ReadonlyArray<HarnessImportReport>> {
        if (params.directory === "" || params.ref === "" || !(await this.source.exists(params.directory))) {
            throw new HarnessError({ code: HarnessErrorCode.ImportRejected })
        }
        const converted = convertRawHarness(await this.source.read(params.directory))
        if (converted.issues.length > 0) {
            converted.issues.forEach((issue) =>
                this.logger.warn(HarnessLogEvent.Imported, { path: issue.path, code: issue.code, status: "invalid" }),
            )
            throw new HarnessError({ code: HarnessErrorCode.ContentInvalid })
        }
        const reports: Array<HarnessImportReport> = []
        await eachInOrder(storeItemsOf(converted), async (item) => {
            const status = await this.store(item, params.ref)
            this.logger.info(HarnessLogEvent.Imported, { kind: item.kind, key: item.key, version: params.ref, status })
            reports.push({ kind: item.kind, key: item.key, status })
        })
        if (reports.some((report) => report.status === "refused")) {
            throw new HarnessError({ code: HarnessErrorCode.VersionConflict })
        }
        return reports
    }

    /** Stores one item as the live version of its key, or leaves it: `created`, `unchanged` or `refused` (the version holds other bytes). */
    async store(item: HarnessStoreItem, version: string): Promise<HarnessImportReport["status"]> {
        const live = await this.entityManager.findOne(HarnessContentEntity, {
            select: { contentHash: true, version: true, pack: true },
            where: { kind: item.kind, contentKey: item.key, status: "published" },
        })
        if (live?.contentHash === item.hash) {
            await this.announceUnchanged({ ...item, version: live.version, pack: live.pack })
            return "unchanged"
        }
        const sameVersion = await this.entityManager.findOne(HarnessContentEntity, {
            select: { contentHash: true },
            where: { kind: item.kind, contentKey: item.key, version },
        })
        if (sameVersion !== null) return sameVersion.contentHash === item.hash ? "unchanged" : "refused"
        const archive =
            item.packFiles === null
                ? null
                : sourceArchiveOf(item.packFiles.map((file) => ({ path: file.path, content: file.text })))
        const announcement = await this.claimCheckOf({ ...item, version, pack: archive?.content ?? null })
        await this.entityManager.transaction(async (manager) => {
            await manager.update(
                HarnessContentEntity,
                { kind: item.kind, contentKey: item.key, status: "published" },
                { status: "superseded" },
            )
            const existing = await manager.findOne(HarnessContentEntity, {
                where: { kind: item.kind, contentKey: item.key, version },
            })
            if (existing === null) {
                const entity = Object.assign(new HarnessContentEntity(), {
                    kind: item.kind,
                    contentKey: item.key,
                    version,
                    contentHash: item.hash,
                    status: "published",
                    sortIndex: item.order,
                    content: item.content,
                    pack: archive?.content ?? null,
                    packSha256: archive?.sha256 ?? null,
                    importedAt: this.clock.now(),
                })
                await manager.save(HarnessContentEntity, entity)
            }
            await this.announce(manager, item, announcement)
        })
        return "created"
    }

    /** Announces again an unchanged live item that ships a tarball, in a transaction of its own; any other item opens none. */
    private async announceUnchanged(row: HarnessPackRow): Promise<void> {
        const announcement = await this.claimCheckOf(row)
        if (announcement === null) return
        await this.entityManager.transaction((manager) => this.announce(manager, row, announcement))
    }

    /**
     * Stores the objects of an item that ships a tarball and answers the announcement that names them; an app with no bus, or an
     * item that ships no tarball, announces nothing (null). An app with a bus and no object storage is HARNESS_CONTENT_STORE_MISSING.
     */
    private async claimCheckOf(row: HarnessPackRow): Promise<HarnessPackPublishedPayload | null> {
        const upload = harnessPackUploadOf(row)
        if (this.bus === undefined || upload === null) return null
        if (this.contentStore === undefined) throw new HarnessError({ code: HarnessErrorCode.ContentStoreMissing })
        const store = this.contentStore
        const [pack, build] = await Promise.all([
            store.putContent(upload.pack, PACK_CONTENT_TYPE),
            upload.build === null ? Promise.resolve(null) : store.putContent(upload.build, BUILD_CONTENT_TYPE),
        ])
        return { kind: upload.kind, key: upload.key, version: upload.version, pack, build }
    }

    /** Publishes an announcement in the transaction given; no announcement publishes nothing. */
    private async announce(
        manager: EntityManager,
        item: Pick<HarnessStoreItem, "kind" | "key" | "hash">,
        announcement: HarnessPackPublishedPayload | null,
    ): Promise<void> {
        if (this.bus === undefined || announcement === null) return
        const dedupeKey = `harness-pack:${item.kind}:${item.key}:${item.hash}`
        await this.bus.publish(HarnessPackPublishedEvent.create(announcement, dedupeKey), manager, dedupeKey)
    }
}

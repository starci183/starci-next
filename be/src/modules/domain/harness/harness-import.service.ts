import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { sourceArchiveOf } from "@modules/domain/lesson"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { HarnessError, HarnessErrorCode } from "./errors/harness.error"
import type { HarnessImportReport, ImportHarnessParams } from "./harness.contracts"
import { HarnessLogEvent } from "./harness.log-events"
import { convertRawHarness } from "./harness-raw.policy"
import { InjectHarnessSource, type HarnessSourceReader } from "./harness-source.port"
import { storeItemsOf, type HarnessStoreItem } from "./harness-store.policy"
import { HarnessContentEntity } from "./persistence/entities/harness-content.entity"

@Injectable()
/**
 * Imports the `raw/harness` tree of a content checkout as immutable versions: the whole tree is converted and validated before
 * anything is written; an item whose live version has the same hash is left alone, other bytes under a stored version are refused,
 * and a tree with findings never touches what is live. It is the importer of the current content path (`cli content sync`) and
 * the seed adapter calls the same converter.
 */
export class HarnessImportService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectHarnessSource() private readonly source: HarnessSourceReader,
        @InjectLogger() private readonly logger: Logger,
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
            select: { contentHash: true },
            where: { kind: item.kind, contentKey: item.key, status: "published" },
        })
        if (live?.contentHash === item.hash) return "unchanged"
        const sameVersion = await this.entityManager.findOne(HarnessContentEntity, {
            select: { contentHash: true },
            where: { kind: item.kind, contentKey: item.key, version },
        })
        if (sameVersion !== null) return sameVersion.contentHash === item.hash ? "unchanged" : "refused"
        const archive =
            item.packFiles === null
                ? null
                : sourceArchiveOf(item.packFiles.map((file) => ({ path: file.path, content: file.text })))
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
        })
        return "created"
    }
}

import { isDeepStrictEqual } from "node:util"
import { Injectable } from "@nestjs/common"
import { In, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { isRecord } from "@modules/platform/primitives"
import type { SeedOutcome, SeedSet, StoreIdentity } from "@modules/integrations/seed"
import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import { ProjectCheckDocumentEntity } from "./persistence/entities/project-check-document.entity"

/** The sets of the check set a seed standard carries, as the standard names them. */
export const CHECK_DOCUMENT_SETS = {
    catalog: "project-catalog",
    probes: "project-probes",
    kit: "project-kit",
} as const

const SHA256_LENGTH = 64

const isNonEmptyString = (value: unknown): value is string => typeof value === "string" && value.length > 0

const parseCatalogRecord = (value: unknown): Record<string, unknown> => {
    if (!isRecord(value) || !isRecord(value["data"]) || !isNonEmptyString(value["text"])) {
        throw new ProjectError({ code: ProjectErrorCode.ChecksUnavailable, params: { detail: "PROJECT_CATALOG_INVALID" } })
    }
    return value
}

const parseProbeRecord = (value: unknown): Record<string, unknown> => {
    if (
        !isRecord(value) ||
        !isNonEmptyString(value["id"]) ||
        !isRecord(value["data"]) ||
        !isNonEmptyString(value["text"])
    ) {
        throw new ProjectError({ code: ProjectErrorCode.ChecksUnavailable, params: { detail: "PROJECT_PROBE_INVALID" } })
    }
    return value
}

const parseKitRecord = (value: unknown): Record<string, unknown> => {
    if (
        !isRecord(value) ||
        !isNonEmptyString(value["path"]) ||
        typeof value["text"] !== "string" ||
        typeof value["sha256"] !== "string" ||
        value["sha256"].length !== SHA256_LENGTH
    ) {
        throw new ProjectError({ code: ProjectErrorCode.ChecksUnavailable, params: { detail: "PROJECT_KIT_INVALID" } })
    }
    return value
}

@Injectable()
/** Persistence service for project check-set documents stored by the seed loader. */
export class ProjectCheckDocumentService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Compares a candidate document with the stored row, whatever the order of the keys: a jsonb column does not keep it. */
    async planDocument(set: string, key: string, record: Record<string, unknown>): Promise<SeedOutcome> {
        const held = await this.entityManager.findOne(ProjectCheckDocumentEntity, {
            where: { documentSet: set, documentKey: key },
        })
        if (held === null) return "created"
        return isDeepStrictEqual(held.body, record) ? "unchanged" : "updated"
    }

    /** Upserts a check-set document by set and key. */
    async upsertDocument(set: string, key: string, record: Record<string, unknown>): Promise<void> {
        const existing = await this.entityManager.findOne(ProjectCheckDocumentEntity, {
            where: { documentSet: set, documentKey: key },
        })
        const entity = Object.assign(existing ?? new ProjectCheckDocumentEntity(), {
            documentSet: set,
            documentKey: key,
            body: record,
            importedAt: this.clock.now(),
        })
        await this.entityManager.save(ProjectCheckDocumentEntity, entity)
    }

    /** Lists all document keys for one set in ascending order. */
    async keysOf(set: string): Promise<ReadonlyArray<string>> {
        const rows = await this.entityManager.find(ProjectCheckDocumentEntity, {
            select: { documentKey: true },
            where: { documentSet: set },
            order: { documentKey: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => row.documentKey)
    }

    /** Reads the catalog and probe documents for the check-set store adapter. */
    readCatalogAndProbes(): Promise<ReadonlyArray<ProjectCheckDocumentEntity>> {
        return this.entityManager.find(ProjectCheckDocumentEntity, {
            where: { documentSet: In([CHECK_DOCUMENT_SETS.catalog, CHECK_DOCUMENT_SETS.probes]) },
            order: { documentSet: "ASC", documentKey: "ASC" },
            take: LIST_ROWS_MAX,
        })
    }

    /** Reads the documents of the starter kit, in path order. */
    readKit(): Promise<ReadonlyArray<ProjectCheckDocumentEntity>> {
        return this.entityManager.find(ProjectCheckDocumentEntity, {
            where: { documentSet: CHECK_DOCUMENT_SETS.kit },
            order: { documentKey: "ASC" },
            take: LIST_ROWS_MAX,
        })
    }
}

/** One document of the check set held in the database, keyed by set and natural key; a record is stored verbatim. */
abstract class ProjectCheckDocumentSet implements SeedSet {
    abstract readonly set: string

    constructor(protected readonly documents: ProjectCheckDocumentService) {}

    /** Answers the record when it is valid for its set and the key it carries; throws otherwise. */
    protected abstract judge(key: string, value: unknown): Record<string, unknown>

    /** What the record would do: create, update or nothing. */
    plan(key: string, value: unknown): Promise<SeedOutcome> {
        return this.documents.planDocument(this.set, key, this.judge(key, value))
    }

    /** Upserts the document by its natural key and answers what it did. */
    async apply(key: string, value: unknown): Promise<SeedOutcome> {
        const outcome = await this.plan(key, value)
        if (outcome === "unchanged") return "unchanged"
        await this.documents.upsertDocument(this.set, key, this.judge(key, value))
        return outcome
    }

    /** The keys the set holds. */
    keys(): Promise<ReadonlyArray<string>> {
        return this.documents.keysOf(this.set)
    }

    /** The natural key is the identity of the document. */
    async identityOf(key: string): Promise<StoreIdentity> {
        return (await this.keys()).includes(key) ? key : null
    }
}

@Injectable()
/** The `project-catalog` set: one record, `catalog`, holding the parsed catalog and its text. */
export class ProjectCatalogSeedSet extends ProjectCheckDocumentSet implements SeedSet {
    readonly set: "project-catalog" = CHECK_DOCUMENT_SETS.catalog

    constructor(documents: ProjectCheckDocumentService) {
        super(documents)
    }

    protected judge(key: string, value: unknown): Record<string, unknown> {
        if (key !== "catalog") {
            throw new ProjectError({ code: ProjectErrorCode.ChecksUnavailable, params: { detail: "PROJECT_CATALOG_KEY" } })
        }
        return parseCatalogRecord(value)
    }
}

@Injectable()
/** The `project-probes` set: one record per shared probe, keyed by the probe id. */
export class ProjectProbesSeedSet extends ProjectCheckDocumentSet implements SeedSet {
    readonly set: "project-probes" = CHECK_DOCUMENT_SETS.probes

    constructor(documents: ProjectCheckDocumentService) {
        super(documents)
    }

    protected judge(key: string, value: unknown): Record<string, unknown> {
        const parsed = parseProbeRecord(value)
        if (parsed["id"] !== key) {
            throw new ProjectError({
                code: ProjectErrorCode.ChecksUnavailable,
                params: { detail: "PROJECT_PROBE_KEY_MISMATCH" },
            })
        }
        return parsed
    }
}

@Injectable()
/** The `project-kit` set: one record per file of the folder `starci-relay init` copies into a learner project, keyed by its path. */
export class ProjectKitSeedSet extends ProjectCheckDocumentSet implements SeedSet {
    readonly set: "project-kit" = CHECK_DOCUMENT_SETS.kit

    constructor(documents: ProjectCheckDocumentService) {
        super(documents)
    }

    protected judge(key: string, value: unknown): Record<string, unknown> {
        const parsed = parseKitRecord(value)
        if (parsed["path"] !== key) {
            throw new ProjectError({
                code: ProjectErrorCode.ChecksUnavailable,
                params: { detail: "PROJECT_KIT_KEY_MISMATCH" },
            })
        }
        return parsed
    }
}

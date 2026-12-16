import { Injectable } from "@nestjs/common"
import type { SeedOutcome, SeedSet, StoreIdentity } from "@modules/integrations/seed"
import { HarnessError, HarnessErrorCode } from "./errors/harness.error"
import { HarnessImportService } from "./harness-import.service"
import { HARNESS_SEED_KINDS, harnessItemOf, harnessVersionOf } from "./harness-seed.policy"

/** One harness set of a seed standard, generic over its kind: the records are converted items, stored as immutable versions by content hash. */
abstract class HarnessSeedSet implements SeedSet {
    abstract readonly set: string

    constructor(protected readonly importer: HarnessImportService) {}

    /** What the record would do: create, add a version of a key already held, or nothing. */
    async plan(_key: string, value: unknown): Promise<SeedOutcome> {
        const item = this.itemOf(value)
        const liveHash = await this.importer.publishedContentHash(item.kind, item.key)
        if (liveHash === null) return "created"
        return liveHash === item.hash ? "unchanged" : "updated"
    }

    /** Stores the record as the live version of its key and answers what it did. */
    async apply(key: string, value: unknown): Promise<SeedOutcome> {
        const outcome = await this.plan(key, value)
        if (outcome === "unchanged") return outcome
        const item = this.itemOf(value)
        const status = await this.importer.store(item, harnessVersionOf(item))
        if (status === "refused") throw new HarnessError({ code: HarnessErrorCode.VersionConflict })
        return outcome
    }

    /** The keys of the live items of the kind. */
    async keys(): Promise<ReadonlyArray<string>> {
        const kind = HARNESS_SEED_KINDS[this.set]
        if (kind === undefined) return []
        return this.importer.publishedKeys(kind)
    }

    /** The content key is the identity of the item. */
    async identityOf(key: string): Promise<StoreIdentity> {
        return (await this.keys()).includes(key) ? key : null
    }

    private itemOf(value: unknown): NonNullable<ReturnType<typeof harnessItemOf>> {
        const item = harnessItemOf(this.set, value)
        if (item === null) throw new HarnessError({ code: HarnessErrorCode.ContentInvalid })
        return item
    }
}

@Injectable()
/** The `harness-builds` set: the build kits of /harness Build, keyed by build id. */
export class HarnessBuildsSeedSet extends HarnessSeedSet implements SeedSet {
    readonly set = "harness-builds"
    constructor(importer: HarnessImportService) {
        super(importer)
    }
}

@Injectable()
/** The `harness-guides` set: the Use guides of Claude Code and Codex, keyed by tool folder and slug. */
export class HarnessGuidesSeedSet extends HarnessSeedSet implements SeedSet {
    readonly set = "harness-guides"
    constructor(importer: HarnessImportService) {
        super(importer)
    }
}

@Injectable()
/** The `harness-docs` set: the documentation pages, keyed by slug. */
export class HarnessDocsSeedSet extends HarnessSeedSet implements SeedSet {
    readonly set = "harness-docs"
    constructor(importer: HarnessImportService) {
        super(importer)
    }
}

@Injectable()
/** The `harness-probes` set: the doctor probes, keyed by tool and probe id. */
export class HarnessProbesSeedSet extends HarnessSeedSet implements SeedSet {
    readonly set = "harness-probes"
    constructor(importer: HarnessImportService) {
        super(importer)
    }
}

@Injectable()
/** The `harness-doctor-packs` set: the doctor probe tarball of each tool, keyed by tool. */
export class HarnessDoctorPacksSeedSet extends HarnessSeedSet implements SeedSet {
    readonly set = "harness-doctor-packs"
    constructor(importer: HarnessImportService) {
        super(importer)
    }
}

@Injectable()
/** The `harness-traps` set: the trial traps, keyed by trap id. */
export class HarnessTrapsSeedSet extends HarnessSeedSet implements SeedSet {
    readonly set = "harness-traps"
    constructor(importer: HarnessImportService) {
        super(importer)
    }
}

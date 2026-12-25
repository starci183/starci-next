import { Injectable } from "@nestjs/common"
import {
    recordValue,
    type DataEntry,
    type ImportOptions,
    type ImportReport,
    type RefusedKey,
    type SetImport,
    type StoreAdapter,
    type StoreDescription,
} from "@starci/seed"
import { eachInOrder } from "@modules/platform/primitives"
import { SeedError, SeedErrorCode } from "./errors/seed.error"
import { SeedRefusal, type SeedFollowUp, type SeedSet, type StoreIdentity } from "./seed.contracts"
import { InjectDatabaseSeedFollowUps, InjectDatabaseSeedSets } from "./seed.decorators"

/** An export of no entry: its iterator is done at once. */
const NO_ENTRIES: AsyncIterable<DataEntry> = {
    [Symbol.asyncIterator]: () => ({ next: () => Promise.resolve({ done: true, value: undefined }) }),
}

/** The bare seed repository name used as the format and the prefix of each record set schema. */
export const STANDARD_FORMAT = "starci-next-seed-standard"

/**
 * The sets of a standard whose feature the app retired. The loader reads them out of the copy, the door acknowledges them as
 * already equal and writes nothing, and `describe` says so.
 */
export const RETIRED_SETS: ReadonlyArray<string> = ["interview-overlay", "interview-overlay-index"]

const RETIRED_REASON = "the mock interview feature was removed; the door reads these entries and writes nothing"

const byName = (left: string, right: string): number => {
    if (left < right) return -1
    if (left > right) return 1
    return 0
}

/** The counts of one set while the entries stream in. */
interface Tally {
    created: number
    updated: number
    unchanged: number
    refused: Array<RefusedKey>
    seen: Set<string>
}

const emptyTally = (): Tally => ({ created: 0, updated: 0, unchanged: 0, refused: [], seen: new Set() })

@Injectable()
/**
 * The relational database as a store of the data standard (contexts/project/data/store-adapters.yaml): the seed door of `seed-standard` sets
 * (contexts/project/data/seed-door.yaml). It holds the sets the domain capabilities compose into it, each an upsert by natural key
 * through that capability's own tables; it never removes (a mirror only counts what the standard no longer names) and never
 * overwrites what the standard does not carry. A set the standard carries and no capability holds is a refused key
 * (`SEED_SET_NOT_HELD`), so a new kind of content cannot arrive silently unread.
 */
export class DatabaseStore implements StoreAdapter {
    readonly id = "database"
    readonly kind = "database"
    readonly level = "logical"

    constructor(
        @InjectDatabaseSeedSets() private readonly sets: ReadonlyArray<SeedSet>,
        @InjectDatabaseSeedFollowUps() private readonly followUps: ReadonlyArray<SeedFollowUp>,
    ) {}

    /** Lists the sets the store holds and what it does not do. */
    describe(): Promise<StoreDescription> {
        const named = [...this.sets.map((set) => set.set), ...RETIRED_SETS]
        return Promise.resolve({
            sets: named
                .toSorted(byName)
                .map((set) => ({ set, schema: `${STANDARD_FORMAT}/${set}`, form: "record" as const })),
            purposes: ["seed-standard"],
            canExport: false,
            canImport: true,
            cannot: [
                {
                    what: "export of every set",
                    reason: "a standard is authored in its repository, never read back from the app",
                },
                {
                    what: "mirror removal of every set",
                    reason: "an import merges: what the standard no longer names is reported and left",
                },
                ...RETIRED_SETS.map((name) => ({ what: `import of set ${name}`, reason: RETIRED_REASON })),
            ],
        })
    }

    /** Yields nothing: a standard is never exported from the app. */
    export(): AsyncIterable<DataEntry> {
        return NO_ENTRIES
    }

    /**
     * Merges the entries into the sets, by natural key. A dry run only plans (nothing is written); mode `mirror` is allowed in a dry
     * run alone, where it counts the keys the entries do not name as `removed`. After the entries are written the follow-ups run once.
     */
    async import(entries: AsyncIterable<DataEntry>, options: ImportOptions): Promise<ImportReport> {
        if (options.mode === "mirror" && !options.dryRun) {
            throw new SeedError({ code: SeedErrorCode.MirrorNotSupported })
        }
        const tallies = new Map<string, Tally>()
        const items: Array<DataEntry> = []
        for await (const entry of entries) items.push(entry)
        await eachInOrder(items, async (entry) => {
            const tally = tallies.get(entry.set) ?? emptyTally()
            tallies.set(entry.set, tally)
            tally.seen.add(entry.key)
            await this.take(entry, tally, options.dryRun)
        })
        if (!options.dryRun) await eachInOrder(this.followUps, (followUp) => followUp.afterImport())
        const sets: Array<SetImport> = []
        const ordered = [...tallies].toSorted(([left], [right]) => byName(left, right))
        await eachInOrder(ordered, async ([name, tally]) => {
            const held = this.sets.find((set) => set.set === name)
            const absent =
                options.mode === "mirror" && held !== undefined
                    ? (await held.keys()).filter((key) => !tally.seen.has(key))
                    : []
            sets.push({
                set: name,
                created: tally.created,
                updated: tally.updated,
                unchanged: tally.unchanged,
                removed: absent.length,
                refused: tally.refused,
            })
        })
        const moved = sets.some((item) => item.created + item.updated > 0)
        const refused = sets.some((item) => item.refused.length > 0)
        let outcome: ImportReport["outcome"] = "unchanged"
        if (refused) outcome = "partial"
        else if (moved) outcome = "applied"
        return { sets, outcome }
    }

    /** The identity of the row a key names in a set, or null when the set is not held. */
    identityOf(set: string, key: string): Promise<StoreIdentity> {
        const held = this.sets.find((candidate) => candidate.set === set)
        return held === undefined ? Promise.resolve(null) : held.identityOf(key)
    }

    private async take(entry: DataEntry, tally: Tally, dryRun: boolean): Promise<void> {
        if (RETIRED_SETS.includes(entry.set)) {
            tally.unchanged += 1
            return
        }
        const held = this.sets.find((set) => set.set === entry.set)
        if (held === undefined) {
            tally.refused.push({ key: entry.key, code: "SEED_SET_NOT_HELD" })
            return
        }
        try {
            const value: unknown = recordValue(entry)
            const outcome = dryRun ? await held.plan(entry.key, value) : await held.apply(entry.key, value)
            tally[outcome] += 1
        } catch (cause) {
            if (cause instanceof SeedRefusal) {
                tally.refused.push({ key: entry.key, code: cause.code })
                return
            }
            if (cause instanceof SeedError) {
                const refusal = cause.params?.["refusal"]
                tally.refused.push({ key: entry.key, code: typeof refusal === "string" ? refusal : cause.code })
                return
            }
            throw cause
        }
    }
}

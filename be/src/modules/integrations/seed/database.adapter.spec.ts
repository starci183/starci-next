import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { recordEntry, type DataEntry } from "@starci/seed"
import { DatabaseStore, RETIRED_SETS } from "./database.adapter"
import { SeedError, SeedErrorCode } from "./errors/seed.error"
import { DATABASE_SEED_FOLLOW_UPS, DATABASE_SEED_SETS } from "./seed.decorators"
import type { SeedFollowUp, SeedOutcome, SeedSet } from "./seed.contracts"

const entriesOf = (list: ReadonlyArray<DataEntry>): AsyncIterable<DataEntry> => ({
    [Symbol.asyncIterator]: async function* () {
        await Promise.resolve()
        yield* list
    },
})

const answer = async (outcome: SeedOutcome | "refuse"): Promise<SeedOutcome> => {
    await Promise.resolve()
    if (outcome === "refuse") {
        throw new SeedError({ code: SeedErrorCode.SetNotHeld, params: { refusal: "LESSON_RECORD_INVALID" } })
    }
    return outcome
}

const setOf = (outcomes: Record<string, SeedOutcome | "refuse">, held: ReadonlyArray<string> = []): SeedSet => ({
    set: "lessons",
    plan: (key) => answer(outcomes[key] ?? "unchanged"),
    apply: (key) => answer(outcomes[key] ?? "unchanged"),
    keys: () => Promise.resolve(held),
    identityOf: (key) => Promise.resolve(key),
})

const buildStore = async (
    sets: ReadonlyArray<SeedSet>,
    followUps: ReadonlyArray<SeedFollowUp> = [],
): Promise<DatabaseStore> => {
    const provided = [...sets]
    const following = [...followUps]
    const moduleRef = await Test.createTestingModule({
        providers: [
            DatabaseStore,
            { provide: DATABASE_SEED_SETS, useValue: provided },
            { provide: DATABASE_SEED_FOLLOW_UPS, useValue: following },
        ],
    }).compile()
    return moduleRef.get(DatabaseStore)
}

describe("DatabaseStore metadata", () => {
    it("is the logical database store the stack declaration names", async () => {
        const store = await buildStore([])

        expect([store.id, store.kind, store.level]).toEqual(["database", "database", "logical"])
    })

    it("describes the sets it holds and the retired ones, and says what it cannot do", async () => {
        const store = await buildStore([setOf({})])

        const description = await store.describe()

        expect(description.sets).toEqual([
            { set: "interview-overlay", schema: "starci-next-seed-standard/interview-overlay", form: "record" },
            {
                set: "interview-overlay-index",
                schema: "starci-next-seed-standard/interview-overlay-index",
                form: "record",
            },
            { set: "lessons", schema: "starci-next-seed-standard/lessons", form: "record" },
        ])
        expect([description.canImport, description.canExport, description.purposes]).toEqual([
            true,
            false,
            ["seed-standard"],
        ])
        expect(description.cannot.map((item) => item.what)).toContain("import of set interview-overlay")
    })

    it("exports no entry", async () => {
        const store = await buildStore([])
        const first = await store.export()[Symbol.asyncIterator]().next()

        expect(first.done).toBe(true)
    })

    it("answers the identity a set gives, and none for a set nobody holds", async () => {
        const store = await buildStore([setOf({})])

        await expect(store.identityOf("lessons", "a")).resolves.toBe("a")
        await expect(store.identityOf("nothing", "a")).resolves.toBeNull()
    })
})

describe("DatabaseStore import", () => {
    it("counts what each key did, refuses a record a set cannot hold and a set nobody holds, and leaves a retired set alone", async () => {
        const store = await buildStore([setOf({ a: "created", b: "updated", c: "unchanged", d: "refuse" })])
        const entries = ["a", "b", "c", "d"].map((key) => recordEntry("lessons", key, { id: key }))

        const report = await store.import(
            entriesOf([
                ...entries,
                recordEntry("interview-overlay", "x/y/1", {}),
                recordEntry("harness-builds", "agent-cli", {}),
            ]),
            { dryRun: false, mode: "merge" },
        )

        expect(report.outcome).toBe("partial")
        expect(report.sets).toEqual([
            {
                set: "harness-builds",
                created: 0,
                updated: 0,
                unchanged: 0,
                removed: 0,
                refused: [{ key: "agent-cli", code: "SEED_SET_NOT_HELD" }],
            },
            { set: "interview-overlay", created: 0, updated: 0, unchanged: 1, removed: 0, refused: [] },
            {
                set: "lessons",
                created: 1,
                updated: 1,
                unchanged: 1,
                removed: 0,
                refused: [{ key: "d", code: "LESSON_RECORD_INVALID" }],
            },
        ])
        expect(RETIRED_SETS).toContain("interview-overlay")
    })

    it("counts, in a mirror dry run, the keys the standard no longer names and removes nothing", async () => {
        const store = await buildStore([setOf({}, ["a", "old"])])

        const report = await store.import(entriesOf([recordEntry("lessons", "a", { id: "a" })]), {
            dryRun: true,
            mode: "mirror",
        })

        expect(report.sets[0]?.removed).toBe(1)
        expect(report.outcome).toBe("unchanged")
    })

    it("runs the follow-ups once after a written import, and never after a dry run", async () => {
        const followUp = mock<SeedFollowUp>()
        followUp.afterImport.mockResolvedValue(undefined)
        const store = await buildStore([setOf({ a: "updated" })], [followUp])
        const entries = () =>
            entriesOf([recordEntry("lessons", "a", { id: "a" }), recordEntry("lessons", "b", { id: "b" })])

        await store.import(entries(), { dryRun: true, mode: "merge" })
        expect(followUp.afterImport).not.toHaveBeenCalled()
        await store.import(entries(), { dryRun: false, mode: "merge" })

        expect(followUp.afterImport).toHaveBeenCalledTimes(1)
    })

    it("fails the import when a follow-up fails, so the loader runs it again", async () => {
        const followUp = mock<SeedFollowUp>()
        followUp.afterImport.mockRejectedValue(new SeedError({ code: SeedErrorCode.SetNotHeld }))
        const store = await buildStore([setOf({})], [followUp])

        await expect(store.import(entriesOf([]), { dryRun: false, mode: "merge" })).rejects.toBeInstanceOf(SeedError)
    })

    it("refuses a mirror that would write", async () => {
        const store = await buildStore([])

        await expect(store.import(entriesOf([]), { dryRun: false, mode: "mirror" })).rejects.toThrow(
            "SEED_MIRROR_NOT_SUPPORTED",
        )
    })
})

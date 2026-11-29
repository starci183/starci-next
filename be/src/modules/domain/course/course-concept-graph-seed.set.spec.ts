import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import type { FakeTransaction } from "@starci/jest-preset"
import { SeedRefusal } from "@modules/integrations/seed"
import { conceptGraphRecordCheckOf, conceptGraphRecordHashOf, conceptGraphRecordVersionOf } from "./course-concept-graph-record.policy"
import { CourseConceptGraphSeedSet } from "./course-concept-graph-seed.set"
import { conceptGraphRecordFixture } from "./course-lab.testing"
import {
    INSERT_CONCEPT_GRAPH_VERSION,
    PUBLISH_CONCEPT_GRAPH_VERSION,
    SELECT_CONCEPT_GRAPH_VERSION,
    SELECT_PUBLISHED_CONCEPT_GRAPH,
    SELECT_PUBLISHED_CONCEPT_GRAPH_IDS,
    SUPERSEDE_PUBLISHED_CONCEPT_GRAPH,
} from "./persistence/course.sql"

const NOW = "2026-11-29T02:00:00.000Z"
const KEY = "essentials"

const hashOf = (value: unknown): string => {
    const checked = conceptGraphRecordCheckOf(KEY, value)
    if (!checked.ok) throw new Error(checked.refusal)
    return conceptGraphRecordHashOf(checked.record)
}

const changed = (): Record<string, unknown> => ({ ...conceptGraphRecordFixture(), clusters: [{ id: "foundations", vi: "Nền tảng" }, { id: "consistency", vi: "Nhất quán" }] })

const world = (query: ReadonlyArray<readonly [string, unknown]>): { set: CourseConceptGraphSeedSet; tx: FakeTransaction } => {
    const tx = fakeTransaction(mockEntityManager({ query }))
    return { set: new CourseConceptGraphSeedSet(tx.em, new FakeClock(NOW)), tx }
}

const heldRow = (value: unknown) => [
    { graph_id: KEY, version: conceptGraphRecordVersionOf(hashOf(value)), content_hash: hashOf(value) },
]

describe("CourseConceptGraphSeedSet", () => {
    it("is the essentials-concept-graph set", () => {
        expect(world([]).set.set).toBe("essentials-concept-graph")
    })

    it("creates the graph the standard carries and the database does not hold", async () => {
        const { set, tx } = world([
            [SELECT_PUBLISHED_CONCEPT_GRAPH, []],
            [SELECT_CONCEPT_GRAPH_VERSION, []],
            [SUPERSEDE_PUBLISHED_CONCEPT_GRAPH, []],
            [INSERT_CONCEPT_GRAPH_VERSION, [{ graph_id: KEY }]],
        ])

        await expect(set.plan(KEY, conceptGraphRecordFixture())).resolves.toBe("created")
        await expect(set.apply(KEY, conceptGraphRecordFixture())).resolves.toBe("created")

        const insert = tx.committedWrites.find((write) => write.args[0] === INSERT_CONCEPT_GRAPH_VERSION)
        expect(insert?.args[1]).toEqual([
            KEY,
            conceptGraphRecordVersionOf(hashOf(conceptGraphRecordFixture())),
            hashOf(conceptGraphRecordFixture()),
            expect.stringContaining('"id":"saga"'),
            expect.anything(),
        ])
    })

    it("changes nothing for a record whose hash the live version already carries", async () => {
        const { set, tx } = world([[SELECT_PUBLISHED_CONCEPT_GRAPH, heldRow(conceptGraphRecordFixture())]])

        await expect(set.plan(KEY, conceptGraphRecordFixture())).resolves.toBe("unchanged")
        await expect(set.apply(KEY, conceptGraphRecordFixture())).resolves.toBe("unchanged")
        expect(tx.committedWrites).toEqual([])
    })

    it("adds a version that supersedes the live one when the content changed", async () => {
        const { set, tx } = world([
            [SELECT_PUBLISHED_CONCEPT_GRAPH, heldRow(conceptGraphRecordFixture())],
            [SELECT_CONCEPT_GRAPH_VERSION, []],
            [SUPERSEDE_PUBLISHED_CONCEPT_GRAPH, []],
            [INSERT_CONCEPT_GRAPH_VERSION, [{ graph_id: KEY }]],
        ])

        await expect(set.apply(KEY, changed())).resolves.toBe("updated")

        expect(tx.committedWrites.map((write) => write.args[0])).toEqual([
            SUPERSEDE_PUBLISHED_CONCEPT_GRAPH,
            INSERT_CONCEPT_GRAPH_VERSION,
        ])
    })

    it("makes a stored older version live again instead of inserting it twice", async () => {
        const { set, tx } = world([
            [SELECT_PUBLISHED_CONCEPT_GRAPH, heldRow(changed())],
            [SELECT_CONCEPT_GRAPH_VERSION, heldRow(conceptGraphRecordFixture())],
            [SUPERSEDE_PUBLISHED_CONCEPT_GRAPH, []],
            [PUBLISH_CONCEPT_GRAPH_VERSION, []],
        ])

        await expect(set.apply(KEY, conceptGraphRecordFixture())).resolves.toBe("updated")

        expect(tx.committedWrites.map((write) => write.args[0])).toEqual([
            SUPERSEDE_PUBLISHED_CONCEPT_GRAPH,
            PUBLISH_CONCEPT_GRAPH_VERSION,
        ])
    })

    it("refuses a version label already stored with other bytes", async () => {
        const { set, tx } = world([
            [SELECT_PUBLISHED_CONCEPT_GRAPH, heldRow(changed())],
            [
                SELECT_CONCEPT_GRAPH_VERSION,
                [
                    {
                        graph_id: KEY,
                        version: conceptGraphRecordVersionOf(hashOf(conceptGraphRecordFixture())),
                        content_hash: "f".repeat(64),
                    },
                ],
            ],
        ])

        await expect(set.apply(KEY, conceptGraphRecordFixture())).rejects.toMatchObject({ code: "COURSE_VERSION_IMMUTABLE" })
        expect(tx.committedWrites).toEqual([])
    })

    it("refuses a key that is not essentials and a record that is not a graph", async () => {
        const { set } = world([])

        await expect(set.plan("other", conceptGraphRecordFixture())).rejects.toBeInstanceOf(SeedRefusal)
        await expect(set.apply("other", conceptGraphRecordFixture())).rejects.toMatchObject({ code: "COURSE_KEY_MISMATCH" })
        await expect(set.apply(KEY, { id: KEY })).rejects.toMatchObject({ code: "COURSE_CONCEPT_GRAPH_INVALID" })
    })

    it("lists the graph keys with a live record and names the key as the identity of a held graph", async () => {
        const { set } = world([
            [SELECT_PUBLISHED_CONCEPT_GRAPH_IDS, [{ graph_id: KEY }]],
            [SELECT_PUBLISHED_CONCEPT_GRAPH, heldRow(conceptGraphRecordFixture())],
        ])

        await expect(set.keys()).resolves.toEqual([KEY])
        await expect(set.identityOf(KEY)).resolves.toBe(KEY)
    })

    it("names no identity for a graph it does not hold", async () => {
        const { set } = world([[SELECT_PUBLISHED_CONCEPT_GRAPH, []]])

        await expect(set.identityOf(KEY)).resolves.toBeNull()
    })
})

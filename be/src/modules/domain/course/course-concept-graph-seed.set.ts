import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectPrimaryEntityManager } from "@modules/platform/database"
import { SeedRefusal, type SeedOutcome, type SeedSet, type StoreIdentity } from "@modules/integrations/seed"
import {
    conceptGraphRecordCheckOf,
    conceptGraphRecordHashOf,
    conceptGraphRecordVersionOf,
} from "./course-concept-graph-record.policy"
import { COURSE_CONCEPT_GRAPH_KEY } from "./course-concept-graph.contracts"
import {
    INSERT_CONCEPT_GRAPH_VERSION,
    PUBLISH_CONCEPT_GRAPH_VERSION,
    SELECT_CONCEPT_GRAPH_VERSION,
    SELECT_PUBLISHED_CONCEPT_GRAPH,
    SELECT_PUBLISHED_CONCEPT_GRAPH_IDS,
    SUPERSEDE_PUBLISHED_CONCEPT_GRAPH,
} from "./persistence/course.sql"
import type { CourseConceptGraphHashRow } from "./persistence/course.rows"

/** A graph record the standard carries, judged: the record as stored (JSON), its hash and its version label. */
interface JudgedGraph {
    readonly json: string
    readonly hash: string
    readonly version: string
}

/** Judges one entry of the set: a record that does not read, or a key other than `essentials`, is refused with its COURSE_* code. */
const judge = (key: string, value: unknown): JudgedGraph => {
    const checked = conceptGraphRecordCheckOf(key, value)
    if (!checked.ok) throw new SeedRefusal(checked.refusal)
    const hash = conceptGraphRecordHashOf(checked.record)
    return { json: JSON.stringify(checked.record), hash, version: conceptGraphRecordVersionOf(hash) }
}

@Injectable()
/**
 * The `essentials-concept-graph` set of a seed standard (PROJECT-STACKS-13): ONE record, key `essentials`, the concept graph the Essentials
 * catalog draws as a bubble roadmap (owner 2026-11-29). Versioned like a course record (essentials rule 4): a record whose content hash the
 * live version already carries changes nothing; any other content becomes a new immutable version that supersedes the live one; a version
 * label seen again with other bytes is refused (`COURSE_VERSION_IMMUTABLE`).
 */
export class CourseConceptGraphSeedSet implements SeedSet {
    readonly set = "essentials-concept-graph"

    constructor(
        @InjectPrimaryEntityManager() private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** What the record would do: create the graph, add a version, or nothing. */
    async plan(key: string, value: unknown): Promise<SeedOutcome> {
        const judged = judge(key, value)
        const live = await this.liveOf(COURSE_CONCEPT_GRAPH_KEY)
        if (live === undefined) return (await this.versionOf(judged)) === undefined ? "created" : "updated"
        return live.content_hash === judged.hash ? "unchanged" : "updated"
    }

    /** Stores the graph as the live version and answers what it did. */
    async apply(key: string, value: unknown): Promise<SeedOutcome> {
        const judged = judge(key, value)
        const outcome = await this.plan(key, value)
        if (outcome === "unchanged") return outcome
        const held = await this.versionOf(judged)
        if (held !== undefined && held.content_hash !== judged.hash) throw new SeedRefusal("COURSE_VERSION_IMMUTABLE")
        await this.entityManager.transaction(async (manager) => {
            await manager.query(SUPERSEDE_PUBLISHED_CONCEPT_GRAPH, [COURSE_CONCEPT_GRAPH_KEY])
            if (held !== undefined) {
                await manager.query(PUBLISH_CONCEPT_GRAPH_VERSION, [COURSE_CONCEPT_GRAPH_KEY, judged.version])
                return
            }
            const inserted: Array<{ graph_id: string }> = await manager.query(INSERT_CONCEPT_GRAPH_VERSION, [
                COURSE_CONCEPT_GRAPH_KEY,
                judged.version,
                judged.hash,
                judged.json,
                this.clock.now(),
            ])
            if (inserted.length === 0) throw new SeedRefusal("COURSE_VERSION_IMMUTABLE")
        })
        return outcome
    }

    /** The graph keys that have a live record: `essentials` once the graph was seeded. */
    async keys(): Promise<ReadonlyArray<string>> {
        const rows: Array<{ graph_id: string }> = await this.entityManager.query(SELECT_PUBLISHED_CONCEPT_GRAPH_IDS)
        return rows.map((row) => row.graph_id)
    }

    /** The graph key is the identity: every version of the graph hangs on it. */
    async identityOf(key: string): Promise<StoreIdentity> {
        return (await this.liveOf(key)) === undefined ? null : key
    }

    private async liveOf(graphId: string): Promise<CourseConceptGraphHashRow | undefined> {
        const rows: Array<CourseConceptGraphHashRow> = await this.entityManager.query(SELECT_PUBLISHED_CONCEPT_GRAPH, [graphId])
        return rows[0]
    }

    private async versionOf(judged: JudgedGraph): Promise<CourseConceptGraphHashRow | undefined> {
        const rows: Array<CourseConceptGraphHashRow> = await this.entityManager.query(SELECT_CONCEPT_GRAPH_VERSION, [
            COURSE_CONCEPT_GRAPH_KEY,
            judged.version,
        ])
        return rows[0]
    }
}

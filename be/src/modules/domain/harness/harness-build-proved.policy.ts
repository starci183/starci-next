import type { HarnessBuildProvedPayload } from "@modules/events/learning"
import type { HarnessProofRow } from "./harness.contracts"
import type { StoredBuild } from "./harness-progress.policy"

/** The newest attested result of every e2e of one build, keyed by stage and e2e id. */
const newestOf = (build: StoredBuild, proofs: ReadonlyArray<HarnessProofRow>): ReadonlyMap<string, HarnessProofRow> =>
    new Map(
        proofs
            .filter((row) => row.buildId === build.id)
            .map((row) => [`${row.stageId}\u0000${row.e2eId}`, row] as const),
    )

/** Whether every e2e of every stage of the build has a newest attested result that passed. */
export const isBuildProved = (build: StoredBuild, proofs: ReadonlyArray<HarnessProofRow>): boolean => {
    const newest = newestOf(build, proofs)
    return (
        build.stages.length > 0 &&
        build.stages.every((stage) => stage.e2e.every((id) => newest.get(`${stage.id}\u0000${id}`)?.passed === true))
    )
}

/**
 * What learning tells career of a proved build: every e2e of every stage passed in a CI run GitHub attested, so the runs are the
 * attested runs those passes come from, newest first, and the words (build title, stage count, the newest run) come from the build
 * and the proof only. A build that is not proved answers null, so a partial build is never told.
 */
export const buildProvedOf = (
    learnerId: string,
    build: StoredBuild,
    proofs: ReadonlyArray<HarnessProofRow>,
): HarnessBuildProvedPayload | null => {
    if (!isBuildProved(build, proofs)) return null
    const newest = newestOf(build, proofs)
    const rows = build.stages
        .flatMap((stage) => stage.e2e.flatMap((id) => newest.get(`${stage.id}\u0000${id}`) ?? []))
        .sort((a, b) => b.at.localeCompare(a.at) || b.runId.localeCompare(a.runId))
    const last = rows[0]
    if (last === undefined) return null
    const runs = new Map(rows.map((row) => [row.runId, { ref: row.runId, at: row.at }] as const))
    const ci = `#${last.runId} (${(last.commit ?? "").slice(0, 7)})`
    return {
        learnerId,
        buildId: build.id,
        runs: [...runs.values()],
        slotValues: {
            vi: { build: build.title.vi, stages: String(build.stages.length), ci },
            en: { build: build.title.en, stages: String(build.stages.length), ci },
        },
        stages: build.stages.map((stage) => ({
            criterion: stage.title.vi,
            level: 2,
            evidenceQuote: `e2e: ${stage.e2e.join(", ")}`.slice(0, 300),
        })),
    }
}

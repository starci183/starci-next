import type { CliIo, PendingUpload } from "./relay-client.contracts"
import type { LessonScenario, RelayLessonSection } from "./lesson.contracts"
import type { ScenarioResult } from "./scenario-report.policy"
import type { RelaySession } from "./task-run.cli"

/** What fetching a lesson manifest answered: the lesson section, or the exit code after the line was printed. */
export type LessonFetch =
    | {
          /** Marks a verified manifest that carries the asked lesson. */
          readonly kind: "lesson"
          /** The paired relay session the manifest was fetched with. */
          readonly session: RelaySession
          /** The id of the signed manifest, acknowledged before anything runs. */
          readonly manifestId: string
          /** The signed lesson section of the manifest. */
          readonly lesson: RelayLessonSection
      }
    | {
          /** Marks a fetch that printed why nothing may run. */
          readonly kind: "failed"
      }

/** Everything one scenario run needs: where it runs, what it runs and the guard and tier it runs under. */
export interface RunScenarioInput {
    /** The terminal and process access the run prints to and runs commands through. */
    readonly io: CliIo
    /** The lesson repository folder the scenario paths are relative to. */
    readonly root: string
    /** The signed lesson section the scenario belongs to. */
    readonly lesson: RelayLessonSection
    /** The signed scenario to run. */
    readonly scenario: LessonScenario
    /** Extra environment variables that switch the requested guards off. */
    readonly env: Readonly<Record<string, string>>
    /** The names of the guards switched off, reported with the result. */
    readonly names: ReadonlyArray<string>
    /** The task and run ids every upload of this run carries. */
    readonly base: Readonly<Record<string, string>>
    /** The challenge tier the run belongs to, or undefined for a practice run of a public scenario. */
    readonly tier: string | undefined
}

/** What one scenario run left: the result, how the command ended and the uploads of it. */
export interface ScenarioRun {
    /** The scenario result read from the JUnit report. */
    readonly result: ScenarioResult
    /** The exit code the scenario command ended with. */
    readonly exitCode: number
    /** The relay events the run queued for upload. */
    readonly uploads: ReadonlyArray<PendingUpload>
}

/** A manifest the learner agreed to run: the ids its uploads carry and the queue left after its ack was sent. */
export interface ConfirmedManifest {
    /** The task and run ids every upload of this run carries. */
    readonly base: Readonly<Record<string, string>>
    /** The uploads still queued after the manifest ack was flushed. */
    readonly acked: ReadonlyArray<PendingUpload>
}

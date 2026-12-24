import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Minimal scenario run shape read by attempt progress when unlocking hints. */
export interface AttemptRelayRun {
    /** The run slot (e.g. scenario or challenge), or null when the run named none. */
    readonly slot: string | null
    /** The run status (e.g. passed or failed). */
    readonly status: string
    /** The scenario id. */
    readonly scenarioId: string
}

/** Port providing a learner's relayed scenario runs for a lesson; the app names its adapter (`AttemptModule.register({ relayRuns })`). */
export interface AttemptRelayRuns {
    /** Returns the learner's relayed runs for a lesson. */
    getRuns(learnerId: string, lessonId: string): Promise<ReadonlyArray<AttemptRelayRun>>
}

/** Injection token for the attempt relay runs port. */
export const ATTEMPT_RELAY_RUNS: unique symbol = Symbol("domain.attempt.relay.runs")

/** Injects the relayed scenario runs port. */
export const InjectAttemptRelayRuns = (): TypedParameterDecorator<AttemptRelayRuns> =>
    injector<AttemptRelayRuns>(ATTEMPT_RELAY_RUNS)

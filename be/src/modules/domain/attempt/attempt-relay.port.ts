import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Minimal scenario run shape read by attempt progress when unlocking hints. */
export interface AttemptRelayRun {
    /** The run slot (e.g. scenario or challenge). */
    readonly slot: string
    /** The run status (e.g. passed or failed). */
    readonly status: string
    /** The scenario id. */
    readonly scenarioId: string
}

/** Optional port providing a learner's relayed scenario runs for a lesson. */
export interface AttemptRelayRuns {
    /** Returns the learner's relayed runs for a lesson. */
    runs(learnerId: string, lessonId: string): Promise<ReadonlyArray<AttemptRelayRun>>
}

/** Injection token for the optional attempt relay runs port. */
export const ATTEMPT_RELAY_RUNS: unique symbol = Symbol("domain.attempt.relay.runs")

/** Injects the optional relayed scenario runs port. */
export const InjectAttemptRelayRuns = (): TypedParameterDecorator<AttemptRelayRuns> =>
    injector<AttemptRelayRuns>(ATTEMPT_RELAY_RUNS)

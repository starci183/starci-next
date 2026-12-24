import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { HarnessRunRow } from "./harness.contracts"

/** Port providing a learner's relayed harness practice results; the app names its adapter (`HarnessModule.register({ relay })`). */
export interface HarnessRelayResults {
    /** Returns the learner's relayed build e2e results. */
    getBuildResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>>
    /** Returns the learner's relayed doctor probe results. */
    getDoctorResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>>
    /** Returns the learner's relayed trial results. */
    getTrialResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>>
}

/** Injection token for the harness relay results port. */
export const HARNESS_RELAY_RESULTS: unique symbol = Symbol("domain.harness.relay.results")

/** Injects the relayed harness results port. */
export const InjectHarnessRelayResults = (): TypedParameterDecorator<HarnessRelayResults> =>
    injector<HarnessRelayResults>(HARNESS_RELAY_RESULTS)

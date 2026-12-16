import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { HarnessRunRow } from "./harness.contracts"

/** Optional port providing a learner's relayed harness practice results. */
export interface HarnessRelayResults {
    /** Returns the learner's relayed build e2e results. */
    buildResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>>
    /** Returns the learner's relayed doctor probe results. */
    doctorResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>>
    /** Returns the learner's relayed trial results. */
    trialResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>>
}

/** Injection token for the optional harness relay results port. */
export const HARNESS_RELAY_RESULTS: unique symbol = Symbol("domain.harness.relay.results")

/** Injects the optional relayed harness results port. */
export const InjectHarnessRelayResults = (): TypedParameterDecorator<HarnessRelayResults> =>
    injector<HarnessRelayResults>(HARNESS_RELAY_RESULTS)

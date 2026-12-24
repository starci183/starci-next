import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the port that answers whether a learner finished the cases of a lab. */
export const RELAY_LAB_CASES: unique symbol = Symbol("domain.relay.lab-cases")

/** What the relay asks the service that holds the learner's cases before it grades a submission. */
export interface RelayLabCasesPort {
    /**
     * True when every happy and unhappy case of the lab is green for the holder of this access token, by the same states the lesson page
     * shows. A lab without a case is not green. A failure throws: "I do not know" is never an answer.
     */
    allGreen(accessToken: string, lessonId: string): Promise<boolean>
}

/** Injects the lab cases port. Parameter type: RelayLabCasesPort. */
export const InjectRelayLabCases = (): TypedParameterDecorator<RelayLabCasesPort> =>
    injector<RelayLabCasesPort>(RELAY_LAB_CASES)

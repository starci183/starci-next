import { Command } from "@nestjs/cqrs"
import type { ExecuteParams } from "@modules/platform/cqrs"
import type { SetReviewGoalRequest } from "./set-review-goal.contracts"

/** The persisted daily review goal. */
export interface SetReviewGoalResult {
    /** Number of review items the learner aims to finish each day, from 5 to 50. */
    readonly daily: number
}

/** Sets the daily item goal, 5 to 50. */
export class SetReviewGoalCommand extends Command<SetReviewGoalResult> {
    constructor(readonly params: ExecuteParams<SetReviewGoalRequest>) {
        super()
    }
}

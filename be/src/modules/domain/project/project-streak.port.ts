import { Injectable } from "@nestjs/common"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Parameters for recording a qualifying streak action from project evidence. */
export interface ProjectStreakActionParams {
    /** Learner id. */
    readonly learnerId: string
    /** Kind of qualifying action. */
    readonly kind: string
    /** Idempotent reference key. */
    readonly ref: string
}

/** Port through which project evidence records a streak action without coupling to the streak context. */
export interface ProjectStreakPort {
    /** Records one qualifying streak action. */
    recordAction(params: ProjectStreakActionParams): Promise<unknown>
}

/** Token of the project streak port. */
export const PROJECT_STREAK: unique symbol = Symbol("domain.project.streak")

/** Injects the project streak port. Parameter type: ProjectStreakPort. */
export const InjectProjectStreak = (): TypedParameterDecorator<ProjectStreakPort> =>
    injector<ProjectStreakPort>(PROJECT_STREAK)

@Injectable()
/** Default streak adapter when none is bound: records nothing. */
export class NoStreakClient implements ProjectStreakPort {
    /** No-op streak action when no streak adapter is bound. */
    recordAction(_params: ProjectStreakActionParams): Promise<void> {
        return Promise.resolve()
    }
}

import { Command } from "@nestjs/cqrs"
import type { ExperienceChangedPayload } from "@modules/events/career"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeProfileExperienceCommand`. */
export interface RecomputeProfileExperienceRequest {
    /** Validated payload of the experience change event. */
    readonly payload: ExperienceChangedPayload
    /** Source event identifier stored with the projection row. */
    readonly eventId: string
}

/** Recomputes the CV projection of one signed experience item in identity-api. */
export class RecomputeProfileExperienceCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeProfileExperienceRequest>) {
        super()
    }
}

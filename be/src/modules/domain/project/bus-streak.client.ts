import { Injectable } from "@nestjs/common"
import { ProjectStreakOutboxService } from "./project-streak-outbox.service"
import type { ProjectStreakActionParams, ProjectStreakPort } from "./project-streak.port"

@Injectable()
/**
 * Tells the streak of an accepted project run. The streak lives in the learning database, so the run leaves through the career
 * outbox and `learning-worker` records it; one run is told once.
 */
export class BusStreakClient implements ProjectStreakPort {
    constructor(private readonly outbox: ProjectStreakOutboxService) {}

    /** Publishes the accepted run. */
    async recordAction(params: ProjectStreakActionParams): Promise<void> {
        await this.outbox.publish(params.learnerId, params.ref)
    }
}

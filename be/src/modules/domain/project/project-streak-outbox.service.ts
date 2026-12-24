import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { CareerProjectRunAcceptedEvent } from "@modules/events/career"
import type { MessageBus } from "@modules/integrations/bus"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectProjectBus } from "./project.decorators"

@Injectable()
/** Writes accepted project runs to the career outbox, for the learning side that keeps the streak. */
export class ProjectStreakOutboxService {
    constructor(
        @InjectProjectBus() private readonly bus: MessageBus,
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Publishes one accepted run, dated now, which is the day the streak counts it for; the run reference is the dedupe key. */
    async publish(learnerId: string, runRef: string): Promise<void> {
        const dedupeKey = `project.run-accepted:${runRef}`
        const event = CareerProjectRunAcceptedEvent.create(
            { learnerId, runRef, acceptedAt: this.clock.now().toISOString() },
            dedupeKey,
        )
        await this.entityManager.transaction((tx) => this.bus.publish(event, tx, dedupeKey))
    }
}

import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { HarnessBuildProvedEvent } from "@modules/events/learning"
import { BATCH_ROWS, InjectEntityManagerOf } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import { buildProvedOf } from "./harness-build-proved.policy"
import type { StoredBuild } from "./harness-progress.policy"
import { HarnessReadService } from "./harness-read.service"
import { HarnessLogEvent } from "./harness.log-events"
import { HarnessStageProofEntity } from "./persistence/entities/harness-stage-proof.entity"

/** What a run of the announcement over the stored proof told. */
export interface HarnessProvedAnnouncement {
    /** How many learners with a proof were read. */
    readonly learners: number
    /** How many proved builds were told. */
    readonly proved: number
}

/** A learner with a stored proof, as the page query answers it. */
interface ProvingLearner {
    /** The learner. */
    readonly learnerId: string
}

@Injectable()
/**
 * Tells career that a learner's harness build is proved (`learning.harness-build-proved`), always from the stored attested proof
 * and in the transaction that reads or writes it. The CI intake calls it for the build a run proved; `announceStored` tells every
 * proof already stored, and may run again: career keeps the newest fact it knows.
 */
export class HarnessProvedAnnouncementService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        private readonly reads: HarnessReadService,
        @InjectEventBus() private readonly bus: MessageBus,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /** Publishes the fact in the transaction given when the build is proved; answers whether it was. */
    async announce(manager: EntityManager, learnerId: string, build: StoredBuild): Promise<boolean> {
        const payload = buildProvedOf(learnerId, build, await this.reads.proofs(learnerId, manager))
        if (payload === null) return false
        // The newest attested run names the fact: a later run of the build is another one.
        const dedupeKey = `harness-build-proved:${learnerId}:${build.id}:${payload.runs[0]?.ref ?? ""}`
        await this.bus.publish(HarnessBuildProvedEvent.create(payload, dedupeKey), manager, dedupeKey)
        return true
    }

    /** Tells every proved build of every learner with a stored proof, one transaction per learner, and logs how many there were. */
    async announceStored(): Promise<HarnessProvedAnnouncement> {
        const report = await this.announceAfter(null, await this.reads.storedBuilds())
        this.logger.info(HarnessLogEvent.ProvedAnnounced, { ...report })
        return report
    }

    /** One page of learners after the one given, then the pages that follow. */
    private async announceAfter(
        after: string | null,
        builds: ReadonlyArray<StoredBuild>,
    ): Promise<HarnessProvedAnnouncement> {
        const page = await this.learnersAfter(after)
        const last = page.at(-1)
        if (last === undefined) return { learners: 0, proved: 0 }
        let proved = 0
        await eachInOrder(page, async (learnerId) => {
            proved += await this.announceLearner(learnerId, builds)
        })
        if (page.length < BATCH_ROWS) return { learners: page.length, proved }
        const rest = await this.announceAfter(last, builds)
        return { learners: page.length + rest.learners, proved: proved + rest.proved }
    }

    private announceLearner(learnerId: string, builds: ReadonlyArray<StoredBuild>): Promise<number> {
        return this.entityManager.transaction(async (manager) => {
            let told = 0
            await eachInOrder(builds, async (build) => {
                if (await this.announce(manager, learnerId, build)) told += 1
            })
            return told
        })
    }

    /** The next learners with a proof, in id order after the one given. */
    private async learnersAfter(after: string | null): Promise<ReadonlyArray<string>> {
        const query = this.entityManager
            .createQueryBuilder(HarnessStageProofEntity, "proof")
            .select("proof.learnerId", "learnerId")
            .groupBy("proof.learnerId")
            .orderBy("proof.learnerId", "ASC")
            .limit(BATCH_ROWS)
        if (after !== null) query.where("proof.learnerId > :after", { after })
        const rows = await query.getRawMany<ProvingLearner>()
        return rows.map((row) => row.learnerId)
    }
}

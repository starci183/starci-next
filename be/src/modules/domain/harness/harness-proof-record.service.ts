import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder } from "@modules/platform/primitives"
import type { HarnessCiDocument, HarnessCiResult } from "./harness-ci.policy"
import { HarnessProvedAnnouncementService } from "./harness-proved-announcement.service"
import { HarnessReadService } from "./harness-read.service"
import { HarnessLogEvent } from "./harness.log-events"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"
import { HarnessStageProofEntity } from "./persistence/entities/harness-stage-proof.entity"

/** One CI run GitHub attested, for the binding it was attested against. */
export interface AttestedHarnessRun {
    /** The binding as it was when GitHub was asked. */
    readonly binding: HarnessBuildBindingEntity
    /** The repository id GitHub named. */
    readonly repositoryId: string
    /** What the run reports. */
    readonly document: HarnessCiDocument
}

/** How many results a run added to the proof, or null when its binding moved to another repository meanwhile. */
export type RecordedHarnessRun = number | null

@Injectable()
/**
 * Stores the proof of an attested CI run: one row per learner, build, stage, e2e and run, so a repeat adds nothing and two builds
 * reported by one run each get theirs. The proof and the news of a build it proves commit together.
 */
export class HarnessProofRecordService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
        private readonly reads: HarnessReadService,
        private readonly announcements: HarnessProvedAnnouncementService,
    ) {}

    /** Stores the results of the run that belong to the bound build and answers how many were new. */
    async record(run: AttestedHarnessRun): Promise<RecordedHarnessRun> {
        const { binding, document } = run
        const builds = await this.reads.storedBuilds()
        const build = builds.find((each) => each.id === binding.buildId)
        const results =
            build === undefined
                ? []
                : document.results.filter(
                      (result) =>
                          result.build === build.id &&
                          build.stages.some((stage) => stage.id === result.stage && stage.e2e.includes(result.e2e)),
                  )
        return this.entityManager.transaction(async (manager) => {
            if (!(await this.holdBinding(manager, run))) return null
            let recorded = 0
            await eachInOrder(results, async (result) => {
                recorded += await this.insert(manager, run, result)
            })
            this.logger.info(HarnessLogEvent.ProofRecorded, {
                runId: document.runId,
                buildId: binding.buildId,
                recorded,
            })
            if (build !== undefined && recorded > 0) {
                await this.announcements.announce(manager, binding.learnerId, build)
            }
            return recorded
        })
    }

    /**
     * Locks the binding while the run is stored, so two runs of one build are stored one after the other; false when it moved to
     * another repository since GitHub was asked. The first attested run fixes the repository id.
     */
    private async holdBinding(manager: EntityManager, run: AttestedHarnessRun): Promise<boolean> {
        const { binding, repositoryId } = run
        const held = await manager.findOne(HarnessBuildBindingEntity, {
            where: { bindingId: binding.bindingId },
            lock: { mode: "pessimistic_write" },
        })
        if (held?.repository !== binding.repository) return false
        if (held.repositoryId !== null) return held.repositoryId === repositoryId
        await manager.update(HarnessBuildBindingEntity, { bindingId: binding.bindingId }, { repositoryId })
        return true
    }

    private async insert(manager: EntityManager, run: AttestedHarnessRun, result: HarnessCiResult): Promise<number> {
        const inserted = await manager
            .createQueryBuilder(HarnessStageProofEntity, "proof")
            .insert()
            .into(HarnessStageProofEntity)
            .values({
                learnerId: run.binding.learnerId,
                buildId: result.build,
                stageId: result.stage,
                e2eId: result.e2e,
                runId: run.document.runId,
                passed: result.passed,
                commitSha: run.document.commit,
                bindingId: run.binding.bindingId,
                recordedAt: this.clock.now(),
            })
            .orIgnore()
            .returning("e2e_id")
            .execute()
        return Array.isArray(inserted.raw) ? inserted.raw.length : 0
    }
}

import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { HarnessBuildProvedPayload } from "@modules/events/learning"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectExperienceProducer, type ExperienceProducer } from "./experience-producer.port"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"

/** The catalog item a proved harness build grants. */
export const HARNESS_BUILD_ITEM = "harness.build-proved"

/** Anything that says when it was produced. */
interface Dated {
    /** An ISO 8601 instant. */
    readonly at: string
}

const newestAtOf = (entries: ReadonlyArray<Dated>): number =>
    Math.max(0, ...entries.map((entry) => Date.parse(entry.at)))

@Injectable()
/**
 * The harness producer of the experience engine: a build learning says is proved becomes the learner's CV item, resting on its
 * attested CI runs. The same fact may arrive twice, late or from a backfill, so a fact no newer than the evidence an item of the
 * build already holds changes nothing: it never reopens a returned item and never brings back a revoked one.
 */
export class HarnessExperienceService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectExperienceProducer() private readonly producer: ExperienceProducer,
    ) {}

    /** Creates or regrades the item of the proved build; answers false when the fact brought nothing new. */
    async record(proved: HarnessBuildProvedPayload): Promise<boolean> {
        const items = await this.entityManager.find(CareerExperienceItemEntity, {
            select: { itemId: true, evidence: true },
            where: { learnerId: proved.learnerId, itemType: HARNESS_BUILD_ITEM, subject: proved.buildId },
            take: LIST_ROWS_MAX,
        })
        const known = newestAtOf(items.flatMap((item) => item.evidence))
        if (known >= newestAtOf(proved.runs)) return false
        await this.producer.produce({
            learnerId: proved.learnerId,
            itemType: HARNESS_BUILD_ITEM,
            subject: proved.buildId,
            projectId: null,
            evidence: proved.runs.map((run) => ({ kind: "ci-run", ref: run.ref, proofForm: "signed-ci", at: run.at })),
            slotValues: proved.slotValues,
            grade: { result: "pass", criteria: proved.stages },
        })
        return true
    }
}

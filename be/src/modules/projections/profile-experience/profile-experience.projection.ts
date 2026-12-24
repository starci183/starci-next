import { Injectable } from "@nestjs/common"
import { IsNull, Not, type EntityManager } from "typeorm"
import type { ExperienceChangedPayload } from "@modules/events/career"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX, advisoryXactLock } from "@modules/platform/database"
import { ProfileExperienceProjectionEntity } from "./profile-experience.projection-entity"

/** One change of a signed experience item, as `career.experience-changed` states it. */
export interface RecomputeProfileExperienceParams extends ExperienceChangedPayload {
    /** Id of the event that carries the change. */
    readonly sourceEventId: string
}

/** Which public lines are read. */
export interface PublicExperienceLookup {
    /** Id of the learner whose CV is read. */
    readonly learnerId: string
    /** Language the lines are returned in, Vietnamese or English. */
    readonly locale: "vi" | "en"
}

/** One kind of proof under a public line. */
export interface PublicExperienceEvidence {
    /** How it was proved. */
    readonly kind: string
    /** How many problems were accepted when the proof is a count, else null. */
    readonly count: number | null
}

/** One line of a public CV in one language. */
export interface PublicExperienceLine {
    /** The signed line. */
    readonly line: string
    /** The part that granted it. */
    readonly source: string
    /** The public verification code. */
    readonly verificationCode: string
    /** When it was signed, as an ISO-8601 string. */
    readonly signedAt: string
    /** The role the signer signed with. */
    readonly signerRole: string
    /** What the line is about, as a short label. */
    readonly subject: string
    /** The kinds of proof. */
    readonly evidence: Array<PublicExperienceEvidence>
}

@Injectable()
/**
 * The `identity` database's own read model of signed experience, the sole writer of `identity.profile_experience_projections`:
 * identity-worker writes it from `career.experience-changed` and the CV reads it, so identity never asks the career database.
 */
export class ProfileExperienceProjection {
    constructor(
        @InjectEntityManagerOf("identity") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /**
     * Writes the item as the fact states it. Facts may arrive twice or out of order, so one older than the stored revision changes
     * nothing: a late "shown" never brings back a revoked item. The lock covers the first fact of an item, which has no row yet.
     */
    async recomputeItem(params: RecomputeProfileExperienceParams): Promise<void> {
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `profile-experience:${params.itemId}`)
            const held = await manager.findOne(ProfileExperienceProjectionEntity, { where: { itemId: params.itemId } })
            if (held !== null && held.revision > params.revision) return
            const publicLine = params.state === "verified" ? params.publicLine : null
            await manager.upsert(
                ProfileExperienceProjectionEntity,
                {
                    itemId: params.itemId,
                    learnerId: params.learnerId,
                    revision: params.revision,
                    state: params.state,
                    publicLine,
                    signedAt: publicLine === null ? null : new Date(publicLine.signedAt),
                    sourceEventId: params.sourceEventId,
                    updatedAt: this.clock.now(),
                },
                ["itemId"],
            )
        })
    }

    /** How many verified items the learner holds, shown or not; a revoked item no longer counts. */
    getVerifiedCount(learnerId: string): Promise<number> {
        return this.entityManager.count(ProfileExperienceProjectionEntity, { where: { learnerId, state: "verified" } })
    }

    /** The lines of the learner's verified items that they show publicly, newest signature first. */
    async getPublicLines(lookup: PublicExperienceLookup): Promise<ReadonlyArray<PublicExperienceLine>> {
        const rows = await this.entityManager.find(ProfileExperienceProjectionEntity, {
            where: { learnerId: lookup.learnerId, state: "verified", publicLine: Not(IsNull()) },
            order: { signedAt: "DESC", itemId: "DESC" },
            take: LIST_ROWS_MAX,
        })
        return rows.flatMap(({ state, publicLine }): Array<PublicExperienceLine> =>
            state !== "verified" || publicLine === null
                ? []
                : [
                      {
                          line: publicLine.line[lookup.locale],
                          source: publicLine.part,
                          verificationCode: publicLine.verificationCode,
                          signedAt: publicLine.signedAt,
                          signerRole: publicLine.signerRole,
                          subject: publicLine.subject[lookup.locale],
                          evidence: publicLine.evidence.map(({ kind, count }) => ({ kind, count })),
                      },
                  ],
        )
    }
}

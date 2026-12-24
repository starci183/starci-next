import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { eachInOrder } from "@modules/platform/primitives"
import { ProfileError, ProfileErrorCode } from "./errors/profile.error"
import {
    CV_SLUG_ATTEMPTS,
    cvPathOf,
    cvSlugBaseOf,
    cvSlugCandidateOf,
    isEmailLike,
    isUniqueViolation,
    publicNameOf,
} from "./profile-cv.policy"
import { InjectProfileExperience, type ProfileExperienceSource } from "./profile-experience.port"
import type { CvLinkParams, CvLinkView, CvVisibilityParams, PublicCvParams, PublicCvView } from "./profile.contracts"
import { ProfileLearnerEntity } from "./persistence/entities/profile-learner.entity"
import { ProfileService } from "./profile.service"

interface CvLearnerWithSlug extends ProfileLearnerEntity {
    readonly cvSlug: string
}

@Injectable()
/**
 * The CV link of a learner: a slug made once from the display name or the account name (ASCII-folded, kebab-case, a numeric
 * suffix when taken), a switch that makes the CV public, and the public read of the verified lines the learner shows. A CV is
 * private until its learner makes it public; the public read answers the lines only, never a score, a reviewer or an e-mail.
 */
export class ProfileCvService {
    constructor(
        @InjectEntityManagerOf("identity") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly profiles: ProfileService,
        @InjectProfileExperience() private readonly experience: ProfileExperienceSource,
    ) {}

    /** The CV link of a learner; the first read makes the slug. */
    async link(params: CvLinkParams): Promise<CvLinkView> {
        const row = await this.ensureSlug(params)
        return this.viewOf(row)
    }

    /** Makes the CV public or private and answers the link. */
    async setVisibility(params: CvVisibilityParams): Promise<CvLinkView> {
        await this.ensureSlug(params)
        await this.entityManager.update(
            ProfileLearnerEntity,
            { learnerId: params.learnerId },
            { cvPublic: params.isPublic, updatedAt: this.clock.now() },
        )
        const row = await this.ensureSlug(params)
        return this.viewOf(row)
    }

    /** The public CV of a slug: the person and the verified lines they show; a private or unknown CV is PROFILE_CV_NOT_FOUND. */
    async publicCv(params: PublicCvParams): Promise<PublicCvView> {
        const row = await this.entityManager.findOne(ProfileLearnerEntity, {
            where: { cvSlug: params.slug, cvPublic: true },
        })
        if (row === null) throw new ProfileError({ code: ProfileErrorCode.CvNotFound })
        const lines = await this.experience.getPublicLines({ learnerId: row.learnerId, locale: params.locale })
        return {
            displayName: publicNameOf(row.displayName, row.accountName),
            avatarUrl: row.avatarKey === null ? null : await this.profiles.avatarUrlOf(row.avatarKey),
            lines: [...lines],
        }
    }

    /** The row of the learner with a slug: made now from the name when there is none, kept when there is one. */
    private async ensureSlug(params: CvLinkParams): Promise<CvLearnerWithSlug> {
        const held = await this.rowOf(params.learnerId)
        if (held?.cvSlug !== undefined && held.cvSlug !== null) {
            if (params.accountName !== null && params.accountName !== held.accountName) {
                await this.entityManager.update(
                    ProfileLearnerEntity,
                    { learnerId: params.learnerId },
                    { accountName: params.accountName, updatedAt: this.clock.now() },
                )
            }
            return { ...held, cvSlug: held.cvSlug }
        }
        const name = held?.displayName ?? params.accountName ?? ""
        const base = cvSlugBaseOf(isEmailLike(name) ? "" : name)
        await this.storeSlug(params, base, held !== null)
        const stored = await this.rowOf(params.learnerId)
        if (stored?.cvSlug === undefined || stored.cvSlug === null)
            throw new ProfileError({ code: ProfileErrorCode.CvNotFound })
        return { ...stored, cvSlug: stored.cvSlug }
    }

    /** Tries the base, then the base with suffix 2, 3 and so on until the unique index accepts one. */
    private async storeSlug(params: CvLinkParams, base: string, exists: boolean): Promise<void> {
        const attempts = Array.from({ length: CV_SLUG_ATTEMPTS }, (_unused, index) => index + 1)
        let stored = false
        await eachInOrder(attempts, async (attempt) => {
            if (stored) return
            const candidate = cvSlugCandidateOf(base, attempt)
            const now = this.clock.now()
            try {
                if (exists) {
                    await this.entityManager.update(
                        ProfileLearnerEntity,
                        { learnerId: params.learnerId },
                        { cvSlug: candidate, accountName: params.accountName, updatedAt: now },
                    )
                } else {
                    await this.entityManager.insert(ProfileLearnerEntity, {
                        learnerId: params.learnerId,
                        cvSlug: candidate,
                        accountName: params.accountName,
                        updatedAt: now,
                    })
                }
                stored = true
            } catch (cause) {
                if (!isUniqueViolation(cause)) throw cause
            }
        })
        if (!stored) throw new ProfileError({ code: ProfileErrorCode.CvNotFound })
    }

    private async viewOf(row: CvLearnerWithSlug): Promise<CvLinkView> {
        return {
            slug: row.cvSlug,
            path: cvPathOf(row.cvSlug),
            isPublic: row.cvPublic,
            verifiedCount: await this.experience.getVerifiedCount(row.learnerId),
        }
    }

    private rowOf(learnerId: string): Promise<ProfileLearnerEntity | null> {
        return this.entityManager.findOne(ProfileLearnerEntity, { where: { learnerId } })
    }
}

import { Injectable } from "@nestjs/common"
import { In, IsNull, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectCareerOptions } from "./career.decorators"
import type { ReviewerView, SetReviewerParams, Signer } from "./career.contracts"
import { toReviewerView } from "./career.mapper"
import type { CareerOptions } from "./career.options"
import { CareerError, CareerErrorCode } from "./errors/career.error"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"
import { reviewerRowOf } from "./persistence/career.rows"
import { requireTeacher } from "./review-access.policy"
import { careerSettingsOf } from "./review-sla.policy"

@Injectable()
/**
 * The reviewer appointments (data.career.reviewer): only the teacher appoints, rescopes or ends a reviewer, and every change keeps
 * the ended appointment for the audit. A reviewer also needs the account role REVIEWER to sign; the appointment gives the scope.
 */
export class ReviewerService {
    private readonly defaultCapacity: number

    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectCareerOptions() options: CareerOptions,
    ) {
        this.defaultCapacity = careerSettingsOf(options).reviewerCapacity
    }

    /**
     * Appoints a reviewer with a scope, replacing an active appointment, or ends it; ending a subject with no active appointment is
     * refused CAREER_REVIEWER_NOT_FOUND, as is appointing the teacher themself.
     */
    async set(params: SetReviewerParams): Promise<ReviewerView> {
        requireTeacher(params.signer)
        if (params.reviewerId === params.signer.subject) {
            throw new CareerError({ code: CareerErrorCode.ReviewerNotFound })
        }
        const now = this.clock.now()
        return await this.entityManager.transaction(async (manager) => {
            const active = await manager.findOne(CareerReviewerEntity, {
                where: { reviewerId: params.reviewerId, endedAt: IsNull() },
            })
            if (active !== null) {
                active.endedAt = now
                await manager.save(CareerReviewerEntity, active)
            }
            if (params.end) {
                if (active === null) throw new CareerError({ code: CareerErrorCode.ReviewerNotFound })
                return toReviewerView(reviewerRowOf(active, 0))
            }
            const saved = await manager.save(CareerReviewerEntity, {
                reviewerId: params.reviewerId,
                parts: [...new Set(params.parts)],
                capacity: params.capacity ?? this.defaultCapacity,
                conflicts: [...new Set(params.conflicts)],
                appointedBy: params.signer.subject,
                appointedAt: now,
                endedAt: null,
            })
            return toReviewerView(reviewerRowOf(saved, 0))
        })
    }

    /** The active appointments with their open items; only the teacher reads them. */
    async list(signer: Signer): Promise<ReadonlyArray<ReviewerView>> {
        requireTeacher(signer)
        const rows = await this.entityManager.find(CareerReviewerEntity, {
            where: { endedAt: IsNull() },
            order: { appointedAt: "ASC", appointmentId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        if (rows.length === 0) return []
        const openItems = await this.entityManager.find(CareerExperienceItemEntity, {
            where: { assigneeId: In(rows.map((row) => row.reviewerId)), state: "pending-review" },
            select: { assigneeId: true },
            take: LIST_ROWS_MAX,
        })
        const counts = new Map<string, number>()
        for (const item of openItems) {
            if (item.assigneeId !== null) counts.set(item.assigneeId, (counts.get(item.assigneeId) ?? 0) + 1)
        }
        return rows.map((row) => toReviewerView(reviewerRowOf(row, counts.get(row.reviewerId) ?? 0)))
    }
}

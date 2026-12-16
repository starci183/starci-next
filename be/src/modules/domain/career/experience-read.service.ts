import { Injectable } from "@nestjs/common"
import { In, IsNull, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectCareerOptions } from "./career.decorators"
import type {
    CareerSettings,
    MyExperienceView,
    ExperienceLocale,
    ExperienceReviewItemView,
    PublicCvLineView,
    MyExperienceParams,
    ReviewQueueItemView,
    ReviewQueueTab,
    ReviewQueueView,
    Signer,
    SignerRole,
    VerificationView,
    VerifiedExperienceView,
} from "./career.contracts"
import {
    toExperienceItemView,
    toReviewDecisionView,
    toReviewQueueItemView,
    toVerificationView,
    toVerifiedExperienceView,
} from "./career.mapper"
import type { CareerOptions } from "./career.options"
import { isCvLineType, publicEvidenceOf, publicSubjectOf } from "./public-cv-line.policy"
import { CareerError, CareerErrorCode } from "./errors/career.error"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewDecisionEntity } from "./persistence/entities/career-review-decision.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"
import { decisionRowOf, itemRowOf, type ItemRow } from "./persistence/career.rows"
import { CAREER_ROLES, maySign, requireSignerRole, type ReviewerScope } from "./review-access.policy"
import { careerSettingsOf } from "./review-sla.policy"

/** Whether a queue row belongs to a tab. */
const inTab = (item: ReviewQueueItemView, tab: ReviewQueueTab): boolean => {
    if (tab === "overdue") return item.sla === "overdue"
    return tab === "unassigned" ? item.assigneeId === null : true
}

@Injectable()
/**
 * The reads of the experience engine: a learner's own items, a signer's review queue and item, the public verification of a
 * code, and the verified items the path engine counts.
 */
export class ExperienceReadService {
    private readonly settings: CareerSettings

    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectCareerOptions() options: CareerOptions,
    ) {
        this.settings = careerSettingsOf(options)
    }

    /** The items of a learner, newest change first, optionally of one state; pending items are shown to their learner only. */
    async mine(params: MyExperienceParams): Promise<MyExperienceView> {
        const where =
            params.state === null
                ? { learnerId: params.learnerId }
                : { learnerId: params.learnerId, state: params.state }
        const rows = await this.entityManager.find(CareerExperienceItemEntity, {
            where,
            order: { updatedAt: "DESC", itemId: "DESC" },
            take: LIST_ROWS_MAX,
        })
        return {
            items: rows.map((row) => toExperienceItemView(itemRowOf(row), params.locale ?? "vi")),
            hiringMinVerified: this.settings.hiringMinVerified,
        }
    }

    /**
     * The queue of a signer, oldest due first: the teacher sees every pending item with the Overdue and Unassigned tabs; a reviewer
     * with an active appointment sees the items assigned to them. Anyone else is refused CAREER_REVIEW_FORBIDDEN.
     */
    async queue(signer: Signer, tab: ReviewQueueTab): Promise<ReviewQueueView> {
        const role = requireSignerRole(signer)
        if (role === CAREER_ROLES.reviewer) await this.scopeOf(signer)
        const where =
            role === CAREER_ROLES.teacher
                ? { state: "pending-review" as const }
                : { state: "pending-review" as const, assigneeId: signer.subject }
        const rows = await this.entityManager.find(CareerExperienceItemEntity, {
            where,
            order: { dueAt: "ASC", itemId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        const now = this.clock.now()
        const all = rows
            .filter((row) => row.learnerId !== signer.subject)
            .map((row) => toReviewQueueItemView(itemRowOf(row), now, this.settings))
        return {
            role,
            items: all.filter((item) => inTab(item, tab)),
            counts: {
                pending: all.length,
                overdue: all.filter((item) => inTab(item, "overdue")).length,
                unassigned: all.filter((item) => inTab(item, "unassigned")).length,
            },
        }
    }

    /** One item with its audit trail, for a signer who may sign it; the teacher reads any item, verified and revoked included. */
    async item(signer: Signer, itemId: string): Promise<ExperienceReviewItemView> {
        const role = requireSignerRole(signer)
        const scope = role === CAREER_ROLES.reviewer ? await this.scopeOf(signer) : null
        const entity = await this.entityManager.findOne(CareerExperienceItemEntity, { where: { itemId } })
        if (entity === null) throw new CareerError({ code: CareerErrorCode.ItemNotFound })
        const row = itemRowOf(entity)
        this.requireVisible(signer, role, scope, row)
        const decisions = await this.entityManager.find(CareerReviewDecisionEntity, {
            where: { itemId },
            order: { at: "ASC", decisionId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return {
            item: toReviewQueueItemView(row, this.clock.now(), this.settings),
            history: decisions.map((decision) => toReviewDecisionView(decisionRowOf(decision))),
        }
    }

    /** What /verify/{code} shows: the signed line, the signer role and date, or the revoked state; nothing else is public. */
    async verify(code: string): Promise<VerificationView> {
        const entity = await this.entityManager.findOne(CareerExperienceItemEntity, {
            where: { verificationCode: code.trim().toUpperCase(), state: In(["verified", "revoked"]) },
        })
        const view = entity === null ? null : toVerificationView(itemRowOf(entity))
        if (view === null) throw new CareerError({ code: CareerErrorCode.ItemNotFound })
        return view
    }

    /** The verified items of a learner, the only items a path's done, the profile and the CV export count. */
    async verifiedItems(learnerId: string): Promise<ReadonlyArray<VerifiedExperienceView>> {
        const rows = await this.entityManager.find(CareerExperienceItemEntity, {
            where: { learnerId, state: "verified" },
            order: { signedAt: "DESC", itemId: "DESC" },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => toVerifiedExperienceView(itemRowOf(row)))
    }

    /** The verified lines a learner shows publicly in one locale, newest signature first. */
    async publicLines(learnerId: string, locale: ExperienceLocale): Promise<ReadonlyArray<PublicCvLineView>> {
        const rows = await this.entityManager.find(CareerExperienceItemEntity, {
            where: { learnerId, state: "verified", shownPublicly: true },
            order: { signedAt: "DESC", itemId: "DESC" },
            take: LIST_ROWS_MAX,
        })
        return rows.flatMap((row): Array<PublicCvLineView> => {
            const line = row.line ?? row.draftLine
            return line === null || row.signerRole === null || !isCvLineType(row.itemType)
                ? []
                : [
                      {
                          line: line[locale],
                          part: row.part,
                          verificationCode: row.verificationCode,
                          signedAt: (row.signedAt ?? row.updatedAt).toISOString(),
                          signerRole: row.signerRole,
                          subject: publicSubjectOf(row.itemType, row.slotValues, locale),
                          evidence: publicEvidenceOf(row.evidence, row.slotValues, locale),
                      },
                  ]
        })
    }

    /** Refuses an item the signer may not see: their own, or one outside a reviewer's scope that is not assigned to them. */
    private requireVisible(signer: Signer, role: SignerRole, scope: ReviewerScope | null, row: ItemRow): void {
        if (row.learner_id === signer.subject) throw new CareerError({ code: CareerErrorCode.SelfReview })
        const target = { learnerId: row.learner_id, part: row.part, teacherOnly: row.teacher_only }
        const visible =
            maySign(signer, role, scope, target) ||
            (role === CAREER_ROLES.reviewer && row.assignee_id === signer.subject)
        if (!visible) throw new CareerError({ code: CareerErrorCode.ReviewForbidden })
    }

    /** The active appointment of a reviewer; a REVIEWER role without one is refused. */
    private async scopeOf(signer: Signer): Promise<ReviewerScope> {
        const row = await this.entityManager.findOne(CareerReviewerEntity, {
            where: { reviewerId: signer.subject, endedAt: IsNull() },
        })
        if (row === null) throw new CareerError({ code: CareerErrorCode.ReviewForbidden })
        return { parts: row.parts, conflicts: row.conflicts }
    }
}

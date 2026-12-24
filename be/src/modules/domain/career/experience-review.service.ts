import { Injectable } from "@nestjs/common"
import { IsNull, LessThanOrEqual, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { eachInOrder } from "@modules/platform/primitives"
import type {
    AssignExperienceParams,
    DecideExperienceParams,
    DecisionResultView,
    ExperienceItemView,
    ReviewDecisionInput,
    RevokeExperienceParams,
    Signer,
    SignerRole,
} from "./career.contracts"
import { toExperienceItemView } from "./career.mapper"
import { CareerError, CareerErrorCode } from "./errors/career.error"
import { ExperienceAnnouncementService } from "./experience-announcement.service"
import { ExperienceAuditService } from "./experience-audit.service"
import { InjectExperienceNotifier, type ExperienceNotifier } from "./experience-notifier.port"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"
import { itemRowOf, type ItemRow } from "./persistence/career.rows"
import { maySign, requireSignerRole, requireTeacher, type ReviewerScope } from "./review-access.policy"

/** A note with something in it, or null. */
const noteOf = (note: string | null): string | null => {
    const trimmed = note?.trim() ?? ""
    return trimmed === "" ? null : trimmed
}

/** What one decision needs besides its input: the signer, the role and the scope it acts with. */
interface SignerContext {
    readonly signer: Signer
    readonly role: SignerRole
    readonly scope: ReviewerScope | null
}

@Injectable()
/**
 * The signer side of the experience engine: the teacher or an appointed reviewer approves or returns pending items, the teacher
 * revokes a verified item and reassigns a pending one, and overdue items escalate to the teacher.
 */
export class ExperienceReviewService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly audit: ExperienceAuditService,
        private readonly announcement: ExperienceAnnouncementService,
        @InjectExperienceNotifier() private readonly notifier: ExperienceNotifier,
    ) {}

    /** Applies a batch of decisions, each on its own. */
    async decide(params: DecideExperienceParams): Promise<ReadonlyArray<DecisionResultView>> {
        const role = requireSignerRole(params.signer)
        const context: SignerContext = { signer: params.signer, role, scope: await this.scopeOf(params.signer, role) }
        const results: Array<DecisionResultView> = []
        await eachInOrder(params.decisions, async (decision) => {
            results.push(await this.decideOne(context, decision))
        })
        return results
    }

    /** Revokes a verified item with a reason; only the teacher revokes, and the verification page shows it revoked at once. */
    async revoke(params: RevokeExperienceParams): Promise<ExperienceItemView> {
        requireTeacher(params.signer)
        const note = noteOf(params.reason)
        if (note === null) throw new CareerError({ code: CareerErrorCode.ReviewNoteRequired })
        const now = this.clock.now()
        return await this.entityManager.transaction(async (manager) => {
            const row = await this.lock(manager, params.itemId)
            if (row.state !== "verified") throw new CareerError({ code: CareerErrorCode.NotVerified })
            const updated = await manager.update(
                CareerExperienceItemEntity,
                { itemId: row.item_id, revision: row.revision, state: "verified" },
                { state: "revoked", revokedAt: now, shownPublicly: false, revision: row.revision + 1, updatedAt: now },
            )
            const revoked = await this.reloadChanged(manager, row.item_id, updated.affected)
            await this.audit.append({
                manager,
                item: revoked,
                action: "revoke",
                actorId: params.signer.subject,
                actorRole: "TEACHER",
                fromState: row.state,
                note,
                at: now,
            })
            await this.announcement.announce(manager, revoked)
            return toExperienceItemView(revoked)
        })
    }

    /** Assigns a pending item to a reviewer, or back to the teacher's queue; only the teacher reassigns. */
    async assign(params: AssignExperienceParams): Promise<ExperienceItemView> {
        requireTeacher(params.signer)
        if (params.reviewerId !== null) await this.requireReviewer(params.reviewerId)
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const row = await this.lock(manager, params.itemId)
            if (row.state !== "pending-review") throw new CareerError({ code: CareerErrorCode.StateConflict })
            if (row.learner_id === params.reviewerId) throw new CareerError({ code: CareerErrorCode.SelfReview })
            const updated = await manager.update(
                CareerExperienceItemEntity,
                { itemId: row.item_id, revision: row.revision, state: "pending-review" },
                { assigneeId: params.reviewerId, revision: row.revision + 1, updatedAt: now },
            )
            const assigned = await this.reloadChanged(manager, row.item_id, updated.affected)
            await this.audit.append({
                manager,
                item: assigned,
                action: "assign",
                actorId: params.signer.subject,
                actorRole: "TEACHER",
                fromState: row.state,
                note: null,
                at: now,
            })
            return toExperienceItemView(assigned)
        })
    }

    /** Moves the assigned items past their deadline to the teacher's queue, one bounded batch, and answers how many moved. */
    escalateOverdue(): Promise<number> {
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const overdue = await manager.find(CareerExperienceItemEntity, {
                where: { state: "pending-review", dueAt: LessThanOrEqual(now), teacherOnly: false },
                order: { dueAt: "ASC" },
                take: LIST_ROWS_MAX,
                lock: { mode: "pessimistic_write", onLocked: "skip_locked" },
            })
            await eachInOrder(overdue, async (entity) => {
                const fromState = entity.state
                entity.assigneeId = null
                entity.teacherOnly = true
                entity.revision += 1
                entity.updatedAt = now
                const saved = await manager.save(CareerExperienceItemEntity, entity)
                await this.audit.append({
                    manager,
                    item: itemRowOf(saved),
                    action: "escalate",
                    actorId: null,
                    actorRole: "system",
                    fromState,
                    note: null,
                    at: now,
                })
            })
            return overdue.length
        })
    }

    /** Decides one item and answers its new state, or the code that refused it. */
    private async decideOne(context: SignerContext, decision: ReviewDecisionInput): Promise<DecisionResultView> {
        try {
            const row = await this.apply(context, decision)
            await this.notify(row)
            return { itemId: decision.itemId, state: row.state, refusal: null }
        } catch (error: unknown) {
            if (error instanceof CareerError) return { itemId: decision.itemId, state: null, refusal: error.code }
            throw error
        }
    }

    /** Approves or returns one pending item the signer may sign, with its audit row, in one transaction. */
    private apply(context: SignerContext, decision: ReviewDecisionInput): Promise<ItemRow> {
        const note = noteOf(decision.note)
        if (decision.verdict === "return" && note === null) {
            return Promise.reject(new CareerError({ code: CareerErrorCode.ReviewNoteRequired }))
        }
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const row = await this.lock(manager, decision.itemId)
            const target = { learnerId: row.learner_id, part: row.part, teacherOnly: row.teacher_only }
            if (row.learner_id === context.signer.subject) throw new CareerError({ code: CareerErrorCode.SelfReview })
            if (!maySign(context.signer, context.role, context.scope, target)) {
                throw new CareerError({ code: CareerErrorCode.ReviewForbidden })
            }
            if (row.state !== "pending-review") throw new CareerError({ code: CareerErrorCode.ReviewConflict })
            const updated =
                decision.verdict === "approve"
                    ? await manager.update(
                          CareerExperienceItemEntity,
                          { itemId: row.item_id, revision: row.revision, state: "pending-review" },
                          {
                              state: "verified",
                              signerId: context.signer.subject,
                              signerRole: context.role,
                              signedAt: now,
                              dueAt: null,
                              revision: row.revision + 1,
                              updatedAt: now,
                          },
                      )
                    : await manager.update(
                          CareerExperienceItemEntity,
                          { itemId: row.item_id, revision: row.revision, state: "pending-review" },
                          {
                              state: "returned",
                              returnNote: note,
                              returnCount: row.return_count + 1,
                              returnedLine: row.line,
                              returnedEvidenceRevision: row.evidence_revision,
                              dueAt: null,
                              revision: row.revision + 1,
                              updatedAt: now,
                          },
                      )
            const changed = await this.reloadChanged(manager, row.item_id, updated.affected)
            await this.audit.append({
                manager,
                item: changed,
                action: decision.verdict,
                actorId: context.signer.subject,
                actorRole: context.role,
                fromState: row.state,
                note,
                at: now,
            })
            await this.announcement.announce(manager, changed)
            return changed
        })
    }

    /** Tells the learner about a committed verification or return; the link opens their experience list. */
    private notify(row: ItemRow): Promise<void> {
        const kind = row.state === "verified" ? "experience.verified" : "experience.returned"
        return this.notifier.notify(row.learner_id, kind, { itemType: row.item_type, part: row.part }, "/experience")
    }

    /** The active appointment of a reviewer, or null for the teacher, who needs none. */
    private async scopeOf(signer: Signer, role: SignerRole): Promise<ReviewerScope | null> {
        if (role === "TEACHER") return null
        const row = await this.entityManager.findOne(CareerReviewerEntity, {
            where: { reviewerId: signer.subject, endedAt: IsNull() },
        })
        if (row === null) throw new CareerError({ code: CareerErrorCode.ReviewForbidden })
        return { parts: row.parts, conflicts: row.conflicts }
    }

    /** Refuses CAREER_REVIEWER_NOT_FOUND for a subject with no active appointment. */
    private async requireReviewer(reviewerId: string): Promise<void> {
        const row = await this.entityManager.findOne(CareerReviewerEntity, {
            where: { reviewerId, endedAt: IsNull() },
        })
        if (row === null) throw new CareerError({ code: CareerErrorCode.ReviewerNotFound })
    }

    /** Locks an item; an unknown id is not found. */
    private async lock(manager: EntityManager, itemId: string): Promise<ItemRow> {
        const entity = await manager.findOne(CareerExperienceItemEntity, {
            where: { itemId },
            lock: { mode: "pessimistic_write" },
        })
        if (entity === null) throw new CareerError({ code: CareerErrorCode.ItemNotFound })
        return itemRowOf(entity)
    }

    private async reloadChanged(
        manager: EntityManager,
        itemId: string,
        affected: number | undefined,
    ): Promise<ItemRow> {
        if ((affected ?? 0) === 0) throw new CareerError({ code: CareerErrorCode.ReviewConflict })
        const entity = await manager.findOne(CareerExperienceItemEntity, { where: { itemId } })
        if (entity === null) throw new CareerError({ code: CareerErrorCode.ReviewConflict })
        return itemRowOf(entity)
    }
}

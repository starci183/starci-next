import { Injectable } from "@nestjs/common"
import { In, IsNull, Not, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { InjectCareerOptions } from "./career.decorators"
import { InjectCareerPremium, type CareerPremiumSource } from "./career-premium.port"
import type {
    CareerSettings,
    ExperienceItemView,
    LocalizedLine,
    ProduceExperienceParams,
    ShowExperienceParams,
    SubmitExperienceParams,
} from "./career.contracts"
import { toExperienceItemView } from "./career.mapper"
import type { CareerOptions } from "./career.options"
import { acceptLine, draftLineOf, sameLine } from "./cv-line.policy"
import { CareerError, CareerErrorCode } from "./errors/career.error"
import { ExperienceAnnouncementService } from "./experience-announcement.service"
import { ExperienceAuditService, type AppendDecisionParams } from "./experience-audit.service"
import { catalogItemOf, type CatalogItem } from "./experience-catalog.policy"
import type { ExperienceProducer } from "./experience-producer.port"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"
import { CareerReviewerEntity } from "./persistence/entities/career-reviewer.entity"
import { itemRowOf, type ItemRow } from "./persistence/career.rows"
import { careerSettingsOf, dueAtOf } from "./review-sla.policy"

/** The audit fields of a grading row: the system grades, with no note. */
type SystemActor = Pick<AppendDecisionParams, "manager" | "actorId" | "actorRole" | "note" | "at">

/** The system actor of a grading row in the transaction of the change. */
const systemActorOf = (manager: EntityManager, at: Date): SystemActor => ({
    manager,
    actorId: null,
    actorRole: "system",
    note: null,
    at,
})

const formatVerificationCode = (id: string): string => {
    const clean = id.replaceAll("-", "").toUpperCase()
    return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}`
}

@Injectable()
/**
 * The learner side of the experience engine: it turns proved evidence from a producer into an
 * item, drafts its line from the catalog template with every slot filled from the evidence, submits it to pending review with
 * an assignee and a deadline, and shows a verified item on the public profile.
 */
export class ExperienceService implements ExperienceProducer {
    private readonly settings: CareerSettings

    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectIds() private readonly ids: Ids,
        @InjectCareerOptions() options: CareerOptions,
        private readonly audit: ExperienceAuditService,
        private readonly announcement: ExperienceAnnouncementService,
        @InjectCareerPremium() private readonly entitlement: CareerPremiumSource,
    ) {
        this.settings = careerSettingsOf(options)
    }

    /** Creates or regrades the item of a learner, type and subject from proved evidence. */
    produce(params: ProduceExperienceParams): Promise<ExperienceItemView> {
        const catalog = catalogItemOf(params.itemType)
        if (catalog.requiresProject && params.projectId === null) {
            return Promise.reject(new CareerError({ code: CareerErrorCode.ItemTypeUnknown }))
        }
        const passed = params.grade.result === "pass" && params.evidence.length > 0
        const draft = passed ? draftLineOf(catalog, params.slotValues) : null
        const state = passed ? "ai-graded" : "practising"
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const existing = await manager.findOne(CareerExperienceItemEntity, {
                where: {
                    learnerId: params.learnerId,
                    itemType: params.itemType,
                    subject: params.subject,
                    state: Not("revoked"),
                },
                lock: { mode: "pessimistic_write" },
            })
            if (existing === null) {
                return this.createNewItem(manager, params, catalog.part, draft, state, now)
            }
            const current = itemRowOf(existing)
            if (existing.state !== "practising" && existing.state !== "ai-graded" && existing.state !== "returned") {
                return toExperienceItemView(current)
            }
            const fromState = existing.state
            existing.evidence = [...params.evidence]
            existing.slotValues = params.slotValues
            existing.grade = params.grade
            existing.draftLine = draft
            existing.state = state
            existing.evidenceRevision += 1
            existing.revision += 1
            existing.updatedAt = now
            const saved = await manager.save(CareerExperienceItemEntity, existing)
            const regraded = itemRowOf(saved)
            await this.audit.append({
                ...systemActorOf(manager, now),
                item: regraded,
                action: "grade",
                fromState,
            })
            return toExperienceItemView(regraded)
        })
    }

    private async createNewItem(
        manager: EntityManager,
        params: ProduceExperienceParams,
        part: CatalogItem["part"],
        draft: LocalizedLine | null,
        state: "ai-graded" | "practising",
        now: Date,
    ): Promise<ExperienceItemView> {
        const itemId = this.ids.next()
        const saved = await manager.save(CareerExperienceItemEntity, {
            itemId,
            verificationCode: formatVerificationCode(itemId),
            learnerId: params.learnerId,
            itemType: params.itemType,
            part,
            subject: params.subject,
            projectId: params.projectId,
            evidence: [...params.evidence],
            evidenceRevision: 1,
            slotValues: params.slotValues,
            grade: params.grade,
            draftLine: draft,
            line: null,
            state,
            assigneeId: null,
            teacherOnly: false,
            submittedAt: null,
            dueAt: null,
            signerId: null,
            signerRole: null,
            signedAt: null,
            revokedAt: null,
            returnNote: null,
            returnCount: 0,
            returnedLine: null,
            returnedEvidenceRevision: null,
            shownPublicly: false,
            revision: 1,
            createdAt: now,
            updatedAt: now,
        })
        const created = itemRowOf(saved)
        await this.audit.append({
            ...systemActorOf(manager, now),
            item: created,
            action: "grade",
            fromState: null,
        })
        return toExperienceItemView(created)
    }

    /** Sends an ai-graded or returned item to pending review with the learner's line. */
    async submit(params: SubmitExperienceParams): Promise<ExperienceItemView> {
        if (!(await this.entitlement.getHasActiveEntitlement(params.learnerId))) {
            throw new CareerError({ code: CareerErrorCode.PremiumRequired })
        }
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const row = await this.lockOwn(manager, params.learnerId, params.itemId)
            if ((row.state !== "ai-graded" && row.state !== "returned") || row.draft_line === null) {
                throw new CareerError({ code: CareerErrorCode.StateConflict })
            }
            const line = acceptLine(params.line, row.draft_line, row.slot_values)
            const unchanged =
                row.returned_evidence_revision === row.evidence_revision && sameLine(row.returned_line, line)
            if (row.return_count > 0 && unchanged) throw new CareerError({ code: CareerErrorCode.ResubmitUnchanged })
            const teacherOnly = row.return_count >= this.settings.returnsBeforeTeacher
            const assignee = teacherOnly ? null : await this.pickReviewer(manager, row)
            const updated = await manager.update(
                CareerExperienceItemEntity,
                { itemId: row.item_id, revision: row.revision, state: In(["ai-graded", "returned"]) },
                {
                    line,
                    state: "pending-review",
                    assigneeId: assignee,
                    teacherOnly,
                    submittedAt: now,
                    dueAt: dueAtOf(now, teacherOnly, this.settings),
                    revision: row.revision + 1,
                    updatedAt: now,
                },
            )
            if ((updated.affected ?? 0) === 0) throw new CareerError({ code: CareerErrorCode.StateConflict })
            const entity = await manager.findOne(CareerExperienceItemEntity, { where: { itemId: row.item_id } })
            if (entity === null) throw new CareerError({ code: CareerErrorCode.StateConflict })
            const submitted = itemRowOf(entity)
            await this.audit.append({
                manager,
                item: submitted,
                action: row.return_count > 0 ? "resubmit" : "submit",
                actorId: params.learnerId,
                actorRole: "learner",
                fromState: row.state,
                note: null,
                at: now,
            })
            return toExperienceItemView(submitted)
        })
    }

    /** Shows a verified item of the learner on the public profile, or hides it; any other item is refused CAREER_NOT_VERIFIED. */
    show(params: ShowExperienceParams): Promise<ExperienceItemView> {
        return this.entityManager.transaction(async (manager) => {
            const row = await this.lockOwn(manager, params.learnerId, params.itemId)
            if (row.state !== "verified") throw new CareerError({ code: CareerErrorCode.NotVerified })
            if (row.shown_publicly === params.shownPublicly) return toExperienceItemView(row)
            const change = {
                shownPublicly: params.shownPublicly,
                revision: row.revision + 1,
                updatedAt: this.clock.now(),
            }
            await manager.update(CareerExperienceItemEntity, { itemId: row.item_id }, change)
            const shown: ItemRow = {
                ...row,
                shown_publicly: change.shownPublicly,
                revision: change.revision,
                updated_at: change.updatedAt,
            }
            await this.announcement.announce(manager, shown)
            return toExperienceItemView(shown)
        })
    }

    /** Locks an item of the learner; another learner's item is not found. */
    private async lockOwn(manager: EntityManager, learnerId: string, itemId: string): Promise<ItemRow> {
        const entity = await manager.findOne(CareerExperienceItemEntity, {
            where: { itemId },
            lock: { mode: "pessimistic_write" },
        })
        if (entity?.learnerId !== learnerId) throw new CareerError({ code: CareerErrorCode.ItemNotFound })
        return itemRowOf(entity)
    }

    /** The reviewer the item goes to, or null for the teacher's queue (Unassigned). */
    private async pickReviewer(manager: EntityManager, row: ItemRow): Promise<string | null> {
        const candidates = await manager.find(CareerReviewerEntity, {
            where: { endedAt: IsNull() },
            order: { appointedAt: "ASC" },
            take: LIST_ROWS_MAX,
        })
        const eligible = candidates.filter(
            (r) =>
                r.reviewerId !== row.learner_id && r.parts.includes(row.part) && !r.conflicts.includes(row.learner_id),
        )
        if (eligible.length === 0) return null
        const openItems = await manager.find(CareerExperienceItemEntity, {
            where: { assigneeId: In(eligible.map((r) => r.reviewerId)), state: "pending-review" },
            select: { assigneeId: true },
            take: LIST_ROWS_MAX,
        })
        const openCounts = new Map<string, number>()
        for (const item of openItems) {
            if (item.assigneeId !== null) openCounts.set(item.assigneeId, (openCounts.get(item.assigneeId) ?? 0) + 1)
        }
        const loads = eligible.map((r) => ({
            reviewerId: r.reviewerId,
            capacity: r.capacity,
            appointedAt: r.appointedAt.getTime(),
            open: openCounts.get(r.reviewerId) ?? 0,
        }))
        const withSpare = loads
            .filter((entry) => entry.open < entry.capacity)
            .sort((a, b) => a.open - b.open || a.appointedAt - b.appointedAt)
        return withSpare[0]?.reviewerId ?? null
    }
}

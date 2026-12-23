import { Injectable } from "@nestjs/common"
import { In, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import {
    InjectEntitlementService,
    type Entitlement,
    type EntitlementService,
} from "@modules/domain/entitlement"
import { PurchaseError, PurchaseErrorCode } from "./errors/purchase.error"
import type {
    ConfirmationRefusal,
    GrantedSettlement,
    HeldPayment,
    Purchase,
    PurchaseSettlement,
    RailConfirmation,
} from "./purchase.contracts"
import { PurchaseLogEvent } from "./purchase.log-events"
import { toPurchasePlan, toPurchaseView } from "./purchase.mapper"
import { noticeHistoryOf, type NoticeHistory } from "./recorded-notices.policy"
import { PurchaseEntity } from "./persistence/entities/purchase.entity"
import { PurchaseEventEntity } from "./persistence/entities/purchase-event.entity"

/** What one verified confirmation does to its locked purchase. */
type SettlementDecision =
    | { readonly kind: "settle"; readonly purchase: Purchase }
    | { readonly kind: "revoke"; readonly purchase: Purchase }
    | { readonly kind: "duplicate" }
    | { readonly kind: "refused"; readonly reason: ConfirmationRefusal }

@Injectable()
/**
 * The one settlement of verified provider confirmations: recorded once under `(rail, provider_ref)`, with the entitlement
 * grant in the same transaction as the paid mark, so a paid order never exists without its grant.
 */
export class PurchaseSettlementService {
    constructor(
        @InjectEntityManagerOf("commerce") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectEntitlementService() private readonly entitlement: EntitlementService,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /**
     * Applies one verified confirmation in one transaction: it locks the purchase by rail and order code, answers a
     * duplicate by its stored provider reference, records paid with its audit event and grants the term through the same
     * transaction, so the paid mark and the grant commit together or not at all and a provider retry after any failure
     * settles again. A void this ledger cannot match to a payment changes no Premium; it raises an operator alert once it
     * is recorded, and again each time the provider repeats it.
     */
    async apply(confirmation: RailConfirmation): Promise<PurchaseSettlement> {
        const settlement = await this.settleOnce(confirmation)
        if (settlement.outcome === "refused" && settlement.reason === "void-unmatched") {
            const event =
                confirmation.state === "voided" ? PurchaseLogEvent.VoidUnmatched : PurchaseLogEvent.PaymentHeld
            this.logger.warn(event, {
                rail: confirmation.rail,
                orderCode: confirmation.orderCode,
                providerRef: confirmation.providerRef,
            })
        }
        return settlement
    }

    /**
     * Settles a payment that was held because its order carries a void nobody could match, once an operator found out which
     * payment that void meant. Its amount and currency were checked before it was held. A payment that is not held, was
     * voided itself, or whose order was settled meanwhile is refused.
     */
    async release(held: HeldPayment): Promise<Entitlement> {
        const now = this.clock.now()
        const settlement = await this.entityManager.transaction(async (manager) => {
            const row = await this.lockedRow(manager, held)
            if (row === null) throw new PurchaseError({ code: PurchaseErrorCode.OrderNotFound })
            const purchase = toPurchaseView(row)
            const history = await this.historyOf(manager, purchase, held)
            if (history.heldOn !== purchase.purchaseId)
                throw new PurchaseError({ code: PurchaseErrorCode.PaymentNotHeld })
            if (purchase.status === "paid" || purchase.status === "failed" || purchase.status === "voided")
                throw new PurchaseError({ code: PurchaseErrorCode.PurchaseNotPayable })
            return this.settle(manager, purchase, held, now)
        })
        this.logger.info(PurchaseLogEvent.PaymentReleased, {
            rail: held.rail,
            orderCode: held.orderCode,
            providerRef: held.providerRef,
        })
        return settlement.granted
    }

    /** Locks the purchase a notice names, or answers null when no order has that code. */
    private lockedRow(manager: EntityManager, notice: HeldPayment): Promise<PurchaseEntity | null> {
        return manager.findOne(PurchaseEntity, {
            where: { rail: notice.rail, orderCode: notice.orderCode },
            lock: { mode: "pessimistic_write" },
        })
    }

    /** Decides and writes one confirmation under the lock of its purchase. */
    private settleOnce(confirmation: RailConfirmation): Promise<PurchaseSettlement> {
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager): Promise<PurchaseSettlement> => {
            const row = await this.lockedRow(manager, confirmation)
            const purchase = row === null ? null : toPurchaseView(row)
            const history = await this.historyOf(manager, purchase, confirmation)
            const decision = this.decisionOf(purchase, confirmation, history)
            if (decision.kind === "duplicate") return { outcome: "duplicate" }
            if (decision.kind === "refused") {
                await this.recordRefusal(manager, purchase, confirmation, decision.reason, now)
                return { outcome: "refused", reason: decision.reason }
            }
            if (decision.kind === "revoke") return this.revoke(manager, decision.purchase, confirmation, now)
            return this.settle(manager, decision.purchase, confirmation, now)
        })
    }

    /** Voids a paid purchase and rebuilds the learner's entitlement from remaining paid orders. */
    private async revoke(
        manager: EntityManager,
        purchase: Purchase,
        confirmation: RailConfirmation,
        now: Date,
    ): Promise<PurchaseSettlement> {
        await advisoryXactLock(manager, purchase.learnerId)
        const voided = await manager.update(
            PurchaseEntity,
            { purchaseId: purchase.purchaseId, status: "paid" },
            { status: "voided", updatedAt: now },
        )
        if ((voided.affected ?? 0) === 0) throw new PurchaseError({ code: PurchaseErrorCode.PurchaseMissing })
        await this.recordRefusal(manager, purchase, confirmation, "voided", now)
        await manager.insert(PurchaseEventEntity, {
            purchaseId: purchase.purchaseId,
            kind: "premium-revoked",
            rail: confirmation.rail,
            providerRef: confirmation.providerRef,
            createdAt: now,
        })
        const standing = await manager.find(PurchaseEntity, {
            where: { learnerId: purchase.learnerId, status: "paid" },
            order: { confirmedAt: "ASC", purchaseId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        const grants = standing.flatMap((row) =>
            row.confirmedAt === null ? [] : [{ term: toPurchasePlan(row.plan), confirmedAt: row.confirmedAt }],
        )
        const entitlement: Entitlement = await this.entitlement.rebuildWith(manager, {
            learnerId: purchase.learnerId,
            revokedTerm: purchase.plan,
            grants,
        })
        return { outcome: "revoked", entitlement }
    }

    /** Marks the purchase paid with its audit event and grants the term, all through the settlement transaction. */
    private async settle(
        manager: EntityManager,
        purchase: Purchase,
        confirmation: HeldPayment,
        now: Date,
    ): Promise<GrantedSettlement> {
        const late = purchase.status !== "pending" || purchase.expiresAt <= now.toISOString()
        await advisoryXactLock(manager, purchase.learnerId)
        const paid = await manager.update(
            PurchaseEntity,
            { purchaseId: purchase.purchaseId, status: In(["pending", "canceled", "expired"]) },
            { status: "paid", providerRef: confirmation.providerRef, confirmedAt: now, updatedAt: now },
        )
        if ((paid.affected ?? 0) === 0) throw new PurchaseError({ code: PurchaseErrorCode.PurchaseMissing })
        await manager.insert(PurchaseEventEntity, {
            purchaseId: purchase.purchaseId,
            kind: late ? "late-paid" : "paid",
            rail: confirmation.rail,
            providerRef: confirmation.providerRef,
            createdAt: now,
        })
        const granted: Entitlement = await this.entitlement.grantWith(manager, {
            learnerId: purchase.learnerId,
            term: purchase.plan,
            confirmedAt: now,
        })
        return { outcome: "granted", granted }
    }

    /** The notices on record for this order and this payment; read under the purchase lock, so neither order of arrival is missed. */
    private async historyOf(
        manager: EntityManager,
        purchase: Purchase | null,
        confirmation: HeldPayment,
    ): Promise<NoticeHistory> {
        const kind = In(["payment-voided", "confirmation-refused"])
        const ofPayment = { rail: confirmation.rail, providerRef: confirmation.providerRef, kind }
        const notices = await manager.find(PurchaseEventEntity, {
            where: purchase === null ? ofPayment : [ofPayment, { purchaseId: purchase.purchaseId, kind }],
            order: { createdAt: "DESC" },
            take: LIST_ROWS_MAX,
        })
        return noticeHistoryOf(notices, confirmation.providerRef)
    }

    /** A void takes back only the payment that paid the order; one that names no payment on record is left to an operator. */
    private voidDecisionOf(
        purchase: Purchase | null,
        confirmation: RailConfirmation,
        history: NoticeHistory,
    ): SettlementDecision {
        if (purchase?.providerRef === confirmation.providerRef) {
            return purchase.status === "paid" ? { kind: "revoke", purchase } : { kind: "refused", reason: "voided" }
        }
        return { kind: "refused", reason: history.refusedBefore ? "voided" : "void-unmatched" }
    }

    private decisionOf(
        purchase: Purchase | null,
        confirmation: RailConfirmation,
        history: NoticeHistory,
    ): SettlementDecision {
        const refused = (reason: ConfirmationRefusal): SettlementDecision => ({ kind: "refused", reason })
        if (confirmation.state === "voided") return this.voidDecisionOf(purchase, confirmation, history)
        if (purchase === null) return refused("order-unknown")
        if (confirmation.state !== "paid") return refused("not-paid")
        if (history.voided) return refused("voided")
        if (purchase.status === "paid")
            return purchase.providerRef === confirmation.providerRef ? { kind: "duplicate" } : refused("already-paid")
        if (purchase.status === "failed" || purchase.status === "voided") return refused("not-payable")
        if (confirmation.currency !== "VND" || purchase.currency !== "VND") return refused("currency-mismatch")
        if (purchase.amountVnd !== confirmation.amount) return refused("amount-mismatch")
        if (history.unexplainedVoid) return refused("void-unmatched")
        return { kind: "settle", purchase }
    }

    private async recordRefusal(
        manager: EntityManager,
        purchase: Purchase | null,
        confirmation: RailConfirmation,
        reason: ConfirmationRefusal,
        now: Date,
    ): Promise<void> {
        await manager
            .createQueryBuilder(PurchaseEventEntity, "event")
            .insert()
            .into(PurchaseEventEntity)
            .values({
                purchaseId: purchase === null ? null : purchase.purchaseId,
                kind: confirmation.state === "voided" ? "payment-voided" : "confirmation-refused",
                rail: confirmation.rail,
                providerRef: confirmation.providerRef,
                orderCode: confirmation.orderCode,
                amountVnd: Number.isSafeInteger(confirmation.amount) ? confirmation.amount : null,
                currency: confirmation.currency,
                reason,
                createdAt: now,
            })
            .orIgnore()
            .execute()
    }
}

import { BATCH_ROWS } from "@modules/platform/database"
import { Injectable } from "@nestjs/common"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { In, IsNull, type EntityManager } from "typeorm"
import { InjectClaimManagers } from "./inbox.decorators"
import { IdempotencyError, IdempotencyErrorCode } from "@modules/platform/idempotency"
import { isRecord } from "@modules/platform/primitives"
import { InboxError, InboxErrorCode } from "./errors/inbox.error"
import { clientSource } from "./client-operation.policy"
import type { ClientOperation, ClientOperationEffect, Inbox } from "./inbox.port"
import { canonicalJson, requestFingerprint } from "./request-fingerprint.policy"
import { InboxClaimEntity } from "./persistence/entities/inbox-claim.entity"
import type { ClaimClientRow } from "./persistence/inbox.rows"

const hasOutcomeValue = (outcome: unknown): boolean =>
    isRecord(outcome) && Object.prototype.hasOwnProperty.call(outcome, "value")

@Injectable()
/** The Inbox adapter over the claims table: the unique (source, event id) pair decides who claims first. */
export class PostgresInbox implements Inbox {
    constructor(
        @InjectClaimManagers() private readonly managers: readonly [EntityManager],
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Claims through the caller transaction when supplied, otherwise through the app's configured manager. */
    async claim(source: string, eventId: string, tx?: EntityManager): Promise<boolean> {
        const manager = tx ?? this.managers[0]
        const result = await manager
            .createQueryBuilder(InboxClaimEntity, "claim")
            .insert()
            .into(InboxClaimEntity)
            .values({ source, eventId, claimedAt: this.clock.now() })
            .orIgnore()
            .returning("event_id")
            .execute()
        return Array.isArray(result.raw) && result.raw.length > 0
    }

    /** Deletes the claim so a redelivery is processed again. */
    async release(source: string, eventId: string): Promise<void> {
        const [manager] = this.managers
        await manager.delete(InboxClaimEntity, { source, eventId, requestFingerprint: IsNull() })
    }

    /** Runs once in the domain transaction, returning the persisted JSON outcome on both the first call and every retry. */
    async runClient<T>(request: ClientOperation, tx: EntityManager, effect: ClientOperationEffect<T>): Promise<T> {
        if (tx.queryRunner?.isTransactionActive !== true)
            throw new InboxError({ code: InboxErrorCode.TransactionRequired })
        const source = clientSource(request)
        const fingerprint = requestFingerprint(request.request)
        const inserted = await tx
            .createQueryBuilder(InboxClaimEntity, "claim")
            .insert()
            .into(InboxClaimEntity)
            .values({
                source,
                eventId: request.idempotencyKey,
                requestFingerprint: fingerprint,
                claimedAt: this.clock.now(),
            })
            .orIgnore()
            .returning("event_id")
            .execute()
        if (!Array.isArray(inserted.raw) || inserted.raw.length === 0) {
            return this.replayExisting<T>(tx, source, request.idempotencyKey, fingerprint)
        }

        const value = await effect()
        try {
            canonicalJson({ value })
        } catch (cause) {
            throw new InboxError({ code: InboxErrorCode.OutcomeInvalid, cause })
        }
        const savedResult = await tx
            .createQueryBuilder(InboxClaimEntity, "claim")
            .update(InboxClaimEntity)
            .set({ outcome: { value } })
            .where("source = :source AND event_id = :eventId", { source, eventId: request.idempotencyKey })
            .returning("outcome")
            .execute()
        if (!Array.isArray(savedResult.raw) || savedResult.raw.length === 0) {
            throw new InboxError({ code: InboxErrorCode.OutcomeMissing })
        }
        return value
    }

    /** A row lock and SKIP LOCKED keep retention from competing with a live retry or another sweep worker. */
    async sweepClients(cutoff: Date, tx: EntityManager): Promise<number> {
        const expired = await tx
            .createQueryBuilder(InboxClaimEntity, "claim")
            .select(["claim.id"])
            .where("claim.source LIKE :prefix", { prefix: "client:%" })
            .andWhere("claim.requestFingerprint IS NOT NULL")
            .andWhere("claim.outcome IS NOT NULL")
            .andWhere("jsonb_typeof(claim.outcome) = 'object'")
            .andWhere("claim.outcome ? 'value'")
            .andWhere("claim.claimedAt < :cutoff", { cutoff })
            .orderBy("claim.claimedAt", "ASC")
            .addOrderBy("claim.source", "ASC")
            .addOrderBy("claim.eventId", "ASC")
            .take(BATCH_ROWS)
            .setLock("pessimistic_write")
            .setOnLocked("skip_locked")
            .getMany()
        if (expired.length === 0) return 0
        const deleted = await tx.delete(InboxClaimEntity, { id: In(expired.map((row) => row.id)) })
        return deleted.affected ?? 0
    }

    private async replayExisting<T>(
        tx: EntityManager,
        source: string,
        eventId: string,
        fingerprint: string,
    ): Promise<T> {
        const existing: ClaimClientRow<T> | undefined = await tx
            .createQueryBuilder(InboxClaimEntity, "claim")
            .select("claim.request_fingerprint", "request_fingerprint")
            .addSelect("claim.outcome", "outcome")
            .where("claim.source = :source AND claim.event_id = :eventId", { source, eventId })
            .setLock("pessimistic_write")
            .getRawOne()
        if (!existing) throw new InboxError({ code: InboxErrorCode.OutcomeMissing })
        if (existing.request_fingerprint !== fingerprint)
            throw new IdempotencyError({ code: IdempotencyErrorCode.KeyReused })
        if (existing.outcome === null || !hasOutcomeValue(existing.outcome))
            throw new InboxError({ code: InboxErrorCode.OutcomeMissing })
        return existing.outcome.value
    }
}

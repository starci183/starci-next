import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"

/** The attempts of one learner as stored, in activity and revision order ($1 = learner id). */
export const STORED_ATTEMPTS: ReturnType<typeof sql> =
    sql`SELECT attempt_id, activity_id, revision, kind, phase, status, failure_code, answer
FROM lesson_attempts WHERE learner_id = $1::uuid ORDER BY activity_id, revision`

/** One learner's persisted entitlement row ($1 = learner id). */
export const ENTITLEMENT_BY_LEARNER: ReturnType<typeof sql> =
    sql`SELECT learner_id, premium_until, updated_at FROM entitlements WHERE learner_id = $1::uuid`

/** The identifier of the purchase persisted under a rail and an order code ($1 = rail, $2 = order code). */
export const PURCHASE_ID_BY_ORDER: ReturnType<typeof sql> =
    sql`SELECT purchase_id FROM purchases WHERE rail = $1 AND order_code = $2`

/** The stored versions of one lesson, oldest first ($1 = lesson id). */
export const LESSON_VERSIONS: ReturnType<typeof sql> =
    sql`SELECT version, status, content_hash, imported_at FROM lesson_versions WHERE lesson_id = $1 ORDER BY imported_at, version`

/** The text of one stored version's content ($1 = lesson id, $2 = version). */
export const LESSON_CONTENT_TEXT: ReturnType<typeof sql> =
    sql`SELECT content::text AS content FROM lesson_versions WHERE lesson_id = $1 AND version = $2`

/** The database clock in epoch milliseconds, which is the clock the signed CI timestamp must agree with. */
export const SERVER_NOW_MS: ReturnType<typeof sql> = sql`SELECT (extract(epoch FROM now()) * 1000)::bigint AS ms`

/** The CI runs of a project with their attestation and the source their evidence was recorded under ($1 project). */
export const CI_RUN_ATTESTATIONS: ReturnType<typeof sql> =
    sql`SELECT r.run_id, r.attestation, e.source FROM project_ci_runs r
JOIN project_evidence e ON e.project_id = r.project_id AND e.run_id = r.run_id
WHERE r.project_id = $1::uuid
ORDER BY r.run_id`

/** How many practice events a device stored ($1 device). */
export const COUNT_RELAY_EVENTS: ReturnType<typeof sql> =
    sql`SELECT count(*)::int AS n FROM relay_events WHERE device_id = $1::uuid`

/** The presence and last activity of a device ($1 device). */
export const RELAY_DEVICE_PRESENCE: ReturnType<typeof sql> =
    sql`SELECT online_since IS NOT NULL AS online, last_seen_at IS NOT NULL AS seen
FROM relay_devices WHERE device_id = $1::uuid`

/** Stores the state of a learner who was last seen some days ago. */
export const STORE_STREAK_STATE: ReturnType<typeof sql> = sql`INSERT INTO streak_states (
    learner_id, current_streak, longest_streak, last_closed_day, last_grant_week, weekly_goal, freezes_held,
    shard_counters, freeze_days, badges, reminder, updated_at
) VALUES ($1::uuid, $2::int, $3::int, $4::date, $5::date, 4, $6::smallint, '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, NULL, now())`

/** The actions of a learner as stored, oldest first ($1 learner). */
export const STORED_STREAK_ACTIONS: ReturnType<typeof sql> = sql`SELECT action_id, shard, kind, day::text AS day
FROM streak_actions WHERE learner_id = $1::uuid ORDER BY recorded_at, action_id`

const INSERT_PREMIUM = sql`INSERT INTO entitlements (learner_id, premium_until, updated_at)
VALUES ($1::uuid, $2::timestamptz, now())`

const PURCHASE_DETAIL_BY_ORDER = sql`SELECT rail, order_code, status, provider_ref, confirmed_at FROM purchases WHERE rail = $1 AND order_code = $2`
const EVENT_COUNT = sql`SELECT count(*)::int AS total FROM purchase_events`
const ENTITLEMENT_COUNT = sql`SELECT count(*)::int AS total FROM entitlements`
const PURCHASE_BY_ID = sql`SELECT order_code, status, plan, amount_vnd FROM purchases WHERE purchase_id = $1::uuid`
const ENTITLEMENT_UNTIL = sql`SELECT premium_until FROM entitlements WHERE learner_id = $1::uuid`
const LEARNER_ATTEMPTS = sql`SELECT activity_id, phase, status FROM lesson_attempts WHERE learner_id = $1::uuid ORDER BY activity_id, revision`
const PURCHASES_BY_LEARNER = sql`SELECT plan, amount_vnd, status FROM purchases WHERE learner_id = $1::uuid`
const REVOKED_NOTICES = sql`SELECT count(*)::int AS n FROM notifications WHERE learner_id = $1::uuid AND kind = 'premium.revoked'`
const GRANT_ACCOUNT_ROLE = sql`UPDATE auth.users SET raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('roles', jsonb_build_array($2::text)) WHERE id = $1`
const DISABLE_ACCOUNT = sql`UPDATE auth.users SET banned_until = now() + interval '1 day' WHERE id = $1`

/** One persisted entitlement row. */
export interface EntitlementRow {
    readonly learner_id: string
    readonly premium_until: Date
    readonly updated_at: Date
}

/** One persisted purchase detail row. */
export interface PurchaseDetailRow {
    readonly rail: string
    readonly order_code: string
    readonly status: string
    readonly provider_ref: string | null
    readonly confirmed_at: Date | null
}

/** One persisted purchase summary row by id. */
export interface PurchaseByIdRow {
    readonly order_code: string
    readonly status: string
    readonly plan: string
    readonly amount_vnd: number
}

/** One learner attempt summary row. */
export interface LearnerAttemptRow {
    readonly activity_id: string
    readonly phase: string
    readonly status: string
}

/** One learner purchase checkout row. */
export interface LearnerPurchaseRow {
    readonly plan: string
    readonly amount_vnd: number
    readonly status: string
}

/** One stored lesson version row. */
export interface LessonVersionRow {
    readonly version: string
    readonly status: string
    readonly content_hash: string
    readonly imported_at: Date
}

/** One CI run attestation row. */
export interface CiRunAttestationRow {
    readonly run_id: string
    readonly attestation: string
    readonly source: string
}

interface TotalRow {
    readonly total: number
}

interface CountRow {
    readonly n: number
}

interface PurchaseIdRow {
    readonly purchase_id: string
}

interface PremiumUntilRow {
    readonly premium_until: Date
}

interface ServerMsRow {
    readonly ms: string
}

/** Gives a learner Premium until a future instant. */
export const persistPremium = async (manager: EntityManager | undefined, learnerId: string): Promise<void> => {
    await manager?.query(INSERT_PREMIUM, [learnerId, "2099-01-01T00:00:00.000Z"])
}

/** Reads persisted entitlement rows for one learner. */
export const readEntitlementByLearner = async (
    manager: EntityManager | undefined,
    learnerId: string,
): Promise<ReadonlyArray<EntitlementRow>> =>
    (await manager?.query<Array<EntitlementRow>>(ENTITLEMENT_BY_LEARNER, [learnerId])) ?? []

/** Reads persisted purchase detail rows by rail and order code. */
export const readPurchaseByOrder = async (
    manager: EntityManager | undefined,
    rail: string,
    orderCode: string,
): Promise<ReadonlyArray<PurchaseDetailRow>> =>
    (await manager?.query<Array<PurchaseDetailRow>>(PURCHASE_DETAIL_BY_ORDER, [rail, orderCode])) ?? []

/** Counts persisted purchase audit events. */
export const countPurchaseEvents = async (manager: EntityManager | undefined): Promise<number> => {
    const rows = await manager?.query<Array<TotalRow>>(EVENT_COUNT)
    return rows?.[0]?.total ?? 0
}

/** Counts persisted entitlements. */
export const countEntitlements = async (manager: EntityManager | undefined): Promise<number> => {
    const rows = await manager?.query<Array<TotalRow>>(ENTITLEMENT_COUNT)
    return rows?.[0]?.total ?? 0
}

/** Reads one purchase by id. */
export const readPurchaseById = async (
    manager: EntityManager | undefined,
    purchaseId: string,
): Promise<ReadonlyArray<PurchaseByIdRow>> =>
    (await manager?.query<Array<PurchaseByIdRow>>(PURCHASE_BY_ID, [purchaseId])) ?? []

/** Reads a learner's persisted entitlement expiry rows. */
export const readLearnerPremiumUntil = async (
    manager: EntityManager | undefined,
    learnerId: string,
): Promise<ReadonlyArray<PremiumUntilRow>> =>
    (await manager?.query<Array<PremiumUntilRow>>(ENTITLEMENT_UNTIL, [learnerId])) ?? []

/** Reads a learner's persisted attempts. */
export const readLearnerAttempts = async (
    manager: EntityManager | undefined,
    learnerId: string,
): Promise<ReadonlyArray<LearnerAttemptRow>> =>
    (await manager?.query<Array<LearnerAttemptRow>>(LEARNER_ATTEMPTS, [learnerId])) ?? []

/** Reads purchases persisted for one learner. */
export const readPurchasesByLearner = async (
    manager: EntityManager | undefined,
    learnerId: string,
): Promise<ReadonlyArray<LearnerPurchaseRow>> =>
    (await manager?.query<Array<LearnerPurchaseRow>>(PURCHASES_BY_LEARNER, [learnerId])) ?? []

/** Reads purchase id rows by rail and order code. */
export const readPurchaseIdByOrder = async (
    manager: EntityManager | undefined,
    rail: string,
    orderCode: string,
): Promise<ReadonlyArray<PurchaseIdRow>> =>
    (await manager?.query<Array<PurchaseIdRow>>(PURCHASE_ID_BY_ORDER, [rail, orderCode])) ?? []

/** Counts `premium.revoked` notifications for one learner. */
export const countRevokedNotices = async (
    manager: EntityManager | undefined,
    learnerId: string,
): Promise<number> => {
    const rows = (await manager?.query<Array<CountRow>>(REVOKED_NOTICES, [learnerId])) ?? []
    return rows[0]?.n ?? 0
}

/** Gives an identity account of the test world one account role, in place of any it held. */
export const grantAccountRole = async (
    manager: EntityManager | undefined,
    accountId: string,
    role: "TEACHER" | "REVIEWER",
): Promise<void> => {
    await manager?.query(GRANT_ACCOUNT_ROLE, [accountId, role])
}

/** Marks an identity account disabled in the test world. */
export const disableIdentityAccount = async (manager: EntityManager | undefined, accountId: string): Promise<void> => {
    await manager?.query(DISABLE_ACCOUNT, [accountId])
}

/** Reads stored versions of one lesson. */
export const readLessonVersions = async (
    manager: EntityManager | undefined,
    lessonId: string,
): Promise<ReadonlyArray<LessonVersionRow>> =>
    (await manager?.query<Array<LessonVersionRow>>(LESSON_VERSIONS, [lessonId])) ?? []

/** Reads the database server clock in epoch milliseconds. */
export const readServerNowMs = async (manager: EntityManager | undefined): Promise<number> => {
    const rows = await manager?.query<Array<ServerMsRow>>(SERVER_NOW_MS)
    return Number(rows?.[0]?.ms ?? Date.now())
}

/** Reads CI run attestations for one project. */
export const readCiRunAttestations = async (
    manager: EntityManager | undefined,
    projectId: string,
): Promise<ReadonlyArray<CiRunAttestationRow>> =>
    (await manager?.query<Array<CiRunAttestationRow>>(CI_RUN_ATTESTATIONS, [projectId])) ?? []

/** Counts persisted relay events for one device. */
export const countRelayEvents = async (manager: EntityManager | undefined, deviceId: string): Promise<number> => {
    const rows = await manager?.query<Array<CountRow>>(COUNT_RELAY_EVENTS, [deviceId])
    return rows?.[0]?.n ?? 0
}

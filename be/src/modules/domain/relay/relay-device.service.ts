import { Injectable } from "@nestjs/common"
import { In, IsNull, LessThan, MoreThan, Not, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { RelayError, RelayErrorCode } from "./errors/relay.error"
import { InjectRelayDisabledAccounts, type RelayDisabledAccountsPort } from "./relay-disabled-accounts.port"
import { InjectRelayEntitlement, type RelayEntitlementPort } from "./relay-entitlement.port"
import { InjectRelayOptions } from "./relay.decorators"
import type { RelayOptions } from "./relay.options"
import type {
    DevicePairing,
    DevicePrincipal,
    DeviceToken,
    PairingPreview,
    RelayDevice,
    RelayDeviceAllowance,
    StartPairingInput,
} from "./relay.contracts"
import {
    deviceNameOf,
    deviceTokenShaped,
    normalizedUserCode,
    platformOf,
    relayDigest,
    relaySecret,
    userCodeOf,
} from "./relay-pairing.policy"
import { deviceKeyValid, normalizedPairCode, pairCodeDigestOf, pairCodeOf } from "./relay-lab.policy"
import type { RelayPairCode } from "./relay-lab.contracts"
import { RelayDeviceEntity } from "./persistence/entities/relay-device.entity"
import { RelayPairCodeEntity } from "./persistence/entities/relay-pair-code.entity"

/** How many fresh codes are tried when a digest is already held, before the relay answers unavailable. */
const PAIR_CODE_ATTEMPTS = 5

const PAIRED_STATUSES: ReadonlyArray<string> = ["confirmed", "active"]

/** Receipt confirming a device signing key is registered. */
export interface RelayDeviceKeyReceipt {
    /** Always true once the key is registered. */
    readonly registered: boolean
}

@Injectable()
/**
 * The device pairing of the learner relay, the gh-auth-login way: the CLI starts a pairing and polls with its secret
 * device code, the signed-in learner confirms the short user code on the web, and the CLI then takes its own device token
 * once. Codes and tokens are stored only as digests; a device is revocable at any time, and the plan bounds how many a
 * learner holds (Q-R-2).
 */
export class RelayDeviceService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectRelayEntitlement() private readonly entitlement: RelayEntitlementPort,
        @InjectRelayOptions() private readonly options: RelayOptions,
        @InjectRelayDisabledAccounts() private readonly disabled: RelayDisabledAccountsPort,
    ) {}

    /** Opens a pairing for a CLI; a name or platform outside its bounds is refused before anything is stored. */
    async start(input: StartPairingInput): Promise<DevicePairing> {
        const name = deviceNameOf(input.deviceName)
        const platform = platformOf(input.platform)
        if (name === null || platform === null) throw new RelayError({ code: RelayErrorCode.PairingInvalid })
        const now = this.clock.now()
        const expiresAt = new Date(now.getTime() + this.options.pairingTtlSeconds * 1000)
        const deviceCode = relaySecret()
        const userCode = userCodeOf()
        await this.runDb(async () => {
            await this.entityManager.delete(RelayDeviceEntity, { status: "pending", expiresAt: LessThan(now) })
            await this.entityManager.insert(RelayDeviceEntity, {
                deviceCodeDigest: relayDigest(deviceCode),
                userCode,
                name,
                platform,
                status: "pending",
                createdAt: now,
                expiresAt,
            })
        })
        return { deviceCode, userCode, verifyUrl: this.options.verifyUrl, expiresAt: expiresAt.toISOString() }
    }

    /** What the learner sees about a live pending pairing before confirming it; anything else is not found. */
    async preview(userCode: string): Promise<PairingPreview> {
        const code = this.userCodeOrRefuse(userCode)
        const row = await this.runDb(() =>
            this.entityManager.findOne(RelayDeviceEntity, {
                where: { userCode: code, status: "pending", expiresAt: MoreThan(this.clock.now()) },
            }),
        )
        if (row === null) throw new RelayError({ code: RelayErrorCode.CodeNotFound })
        return {
            name: row.name,
            platform: platformOf(row.platform) ?? "linux",
            expiresAt: row.expiresAt.toISOString(),
        }
    }

    /** How many devices the learner may pair, and how many Premium holds: the limits the pairing itself enforces. */
    async allowance(learnerId: string): Promise<RelayDeviceAllowance> {
        return {
            deviceLimit: await this.limitOf(learnerId),
            premiumDeviceLimit: this.options.premiumDeviceLimit,
        }
    }

    /** The device limit of the learner's plan. */
    private async limitOf(learnerId: string): Promise<number> {
        return (await this.entitlement.getHasActiveEntitlement(learnerId))
            ? this.options.premiumDeviceLimit
            : this.options.freeDeviceLimit
    }

    /**
     * Confirms a live pending pairing for the signed-in learner, within the plan's device limit; an unknown or lapsed code
     * is not found whatever the count, and concurrent confirmations of one learner are serialized, so the limit holds.
     */
    async confirm(learnerId: string, userCode: string): Promise<RelayDevice> {
        const code = this.userCodeOrRefuse(userCode)
        const limit = await this.limitOf(learnerId)
        const now = this.clock.now()
        const confirmed = await this.entityManager.transaction(async (manager): Promise<RelayDeviceEntity | null> => {
            await advisoryXactLock(manager, `relay:${learnerId}`)
            const pending = await manager.findOne(RelayDeviceEntity, {
                where: { userCode: code, status: "pending", expiresAt: MoreThan(now) },
            })
            if (pending === null) return null
            const paired = await manager.count(RelayDeviceEntity, {
                where: { learnerId, status: In([...PAIRED_STATUSES]) },
            })
            if (paired >= limit) throw new RelayError({ code: RelayErrorCode.DeviceLimit })
            await manager.update(
                RelayDeviceEntity,
                { deviceId: pending.deviceId, status: "pending", expiresAt: MoreThan(now) },
                { status: "confirmed", learnerId, confirmedAt: now },
            )
            return Object.assign(pending, { status: "confirmed", learnerId, confirmedAt: now })
        })
        if (confirmed === null) throw new RelayError({ code: RelayErrorCode.CodeNotFound })
        return this.deviceOf(confirmed, now)
    }

    /**
     * Exchanges the CLI's device code for its device token, once: pending answers RELAY_PENDING, a token already taken or
     * an unknown or lapsed code answers RELAY_CODE_NOT_FOUND, and a revoked device RELAY_DEVICE_REVOKED.
     */
    async token(deviceCode: string): Promise<DeviceToken> {
        const now = this.clock.now()
        const deviceToken = relaySecret()
        const digest = relayDigest(deviceCode)
        await this.entityManager.transaction(async (manager): Promise<void> => {
            const row = await manager
                .createQueryBuilder(RelayDeviceEntity, "d")
                .setLock("pessimistic_write")
                .where("d.deviceCodeDigest = :digest", { digest })
                .limit(1)
                .getOne()
            if (row === null) throw new RelayError({ code: RelayErrorCode.CodeNotFound })
            if (row.status === "revoked") throw new RelayError({ code: RelayErrorCode.DeviceRevoked })
            if (row.status === "active" || row.expiresAt <= now)
                throw new RelayError({ code: RelayErrorCode.CodeNotFound })
            if (row.status === "pending") throw new RelayError({ code: RelayErrorCode.Pending })
            await manager.update(
                RelayDeviceEntity,
                { deviceId: row.deviceId, status: "confirmed" },
                { status: "active", tokenDigest: relayDigest(deviceToken) },
            )
        })
        return { deviceToken }
    }

    /**
     * The device a bearer device token proves, touching its last contact; an unknown or revoked token is refused, and so is a device of a
     * disabled account, which works again when the account does, unless it was revoked.
     */
    async authenticate(deviceToken: string): Promise<DevicePrincipal> {
        if (!deviceTokenShaped(deviceToken)) throw new RelayError({ code: RelayErrorCode.DeviceRevoked })
        const digest = relayDigest(deviceToken)
        const now = this.clock.now()
        const row = await this.runDb(async () => {
            const found = await this.entityManager.findOne(RelayDeviceEntity, {
                where: { tokenDigest: digest, status: "active" },
            })
            if (found === null || found.learnerId === null) return null
            if (await this.disabled.getIsDisabled(found.learnerId)) return null
            await this.entityManager.update(
                RelayDeviceEntity,
                { deviceId: found.deviceId, status: "active" },
                { lastSeenAt: now },
            )
            return found
        })
        if (row === null || row.learnerId === null) throw new RelayError({ code: RelayErrorCode.DeviceRevoked })
        return { learnerId: row.learnerId, deviceId: row.deviceId }
    }

    /** The device a credential proved, read again for a service that does not hold the devices: refused once it is no longer paired. */
    async self(device: DevicePrincipal): Promise<DevicePrincipal> {
        const found = await this.runDb(() =>
            this.entityManager.findOne(RelayDeviceEntity, {
                where: { deviceId: device.deviceId, learnerId: device.learnerId, status: "active" },
            }),
        )
        if (found === null) throw new RelayError({ code: RelayErrorCode.DeviceRevoked })
        return { learnerId: device.learnerId, deviceId: device.deviceId }
    }

    /** Opens or closes the socket presence of a device; a revoked device is left alone. */
    async presence(deviceId: string, isOpen: boolean): Promise<void> {
        const now = this.clock.now()
        await this.runDb(async () => {
            await this.entityManager.update(
                RelayDeviceEntity,
                { deviceId, status: "active" },
                { onlineSince: isOpen ? now : null, lastSeenAt: now },
            )
        })
    }

    /** Closes every presence a previous relay process left open, at boot. */
    async clearPresence(): Promise<void> {
        await this.runDb(async () => {
            await this.entityManager.update(
                RelayDeviceEntity,
                { onlineSince: Not(IsNull()) },
                { onlineSince: null },
            )
        })
    }

    /** The learner's paired devices, newest first, each with its online state. */
    async devices(learnerId: string): Promise<ReadonlyArray<RelayDevice>> {
        const rows = await this.runDb(() =>
            this.entityManager.find(RelayDeviceEntity, {
                where: { learnerId, status: In([...PAIRED_STATUSES]) },
                order: { confirmedAt: "DESC", deviceId: "ASC" },
                take: LIST_ROWS_MAX,
            }),
        )
        const now = this.clock.now()
        return rows.map((row) => this.deviceOf(row, now))
    }

    /** Revokes one of the learner's devices; its token stops working at once. A foreign or unknown id is not found. */
    async revoke(learnerId: string, deviceId: string): Promise<string> {
        const now = this.clock.now()
        const updated = await this.runDb(async () => {
            const result = await this.entityManager.update(
                RelayDeviceEntity,
                { deviceId, learnerId, status: In([...PAIRED_STATUSES]) },
                { status: "revoked", revokedAt: now, tokenDigest: null },
            )
            return result.affected ?? 0
        })
        if (updated === 0) throw new RelayError({ code: RelayErrorCode.DeviceNotFound })
        return deviceId
    }

    /**
     * Issues a six-digit pairing code for the signed-in learner, valid for `pairingTtlSeconds` (ten minutes) and for one use. Only its
     * digest is stored, and the learner's earlier codes are dropped, so one code is live per learner.
     */
    async issuePairCode(learnerId: string): Promise<RelayPairCode> {
        const now = this.clock.now()
        const expiresAt = new Date(now.getTime() + this.options.pairingTtlSeconds * 1000)
        await this.runDb(async () => {
            await this.entityManager
                .createQueryBuilder(RelayPairCodeEntity, "p")
                .delete()
                .where("expires_at < :now OR used_at IS NOT NULL OR learner_id = :learnerId", { now, learnerId })
                .execute()
        })
        const attempts = Array.from({ length: PAIR_CODE_ATTEMPTS }, (_, index) => index)
        const code = await attempts.reduce<Promise<string | null>>(async (prev) => {
            const found = await prev
            if (found !== null) return found
            const candidate = pairCodeOf()
            const inserted = await this.runDb(async () => {
                const res = await this.entityManager
                    .createQueryBuilder(RelayPairCodeEntity, "p")
                    .insert()
                    .values({ codeDigest: pairCodeDigestOf(candidate), learnerId, createdAt: now, expiresAt })
                    .orIgnore()
                    .returning(["id"])
                    .execute()
                return Array.isArray(res.raw) && res.raw.length > 0
            })
            return inserted ? candidate : null
        }, Promise.resolve(null))
        if (code === null) throw new RelayError({ code: RelayErrorCode.Unavailable })
        return { code, expiresAt: expiresAt.toISOString() }
    }

    /**
     * Exchanges a six-digit pairing code for a new active device and its token, once: the code is spent in the same transaction that
     * creates the device, within the learner's device limit. An unknown, lapsed or used code is RELAY_PAIR_CODE_NOT_FOUND, the three
     * indistinguishable; a name or platform outside its bounds is refused before the code is touched.
     */
    async claimPairCode(code: string, deviceName: string, platform: string): Promise<DeviceToken> {
        const name = deviceNameOf(deviceName)
        const kind = platformOf(platform)
        if (name === null || kind === null) throw new RelayError({ code: RelayErrorCode.PairingInvalid })
        const digits = normalizedPairCode(code)
        if (digits === null) throw new RelayError({ code: RelayErrorCode.PairCodeNotFound })
        const now = this.clock.now()
        const deviceToken = relaySecret()
        const digest = pairCodeDigestOf(digits)
        await this.entityManager.transaction(async (manager): Promise<void> => {
            const row = await manager
                .createQueryBuilder(RelayPairCodeEntity, "p")
                .setLock("pessimistic_write")
                .where("p.codeDigest = :digest", { digest })
                .andWhere("p.usedAt IS NULL")
                .andWhere("p.expiresAt > :now", { now })
                .limit(1)
                .getOne()
            if (row === null) throw new RelayError({ code: RelayErrorCode.PairCodeNotFound })
            const limit = await this.limitOf(row.learnerId)
            await advisoryXactLock(manager, `relay:${row.learnerId}`)
            const paired = await manager.count(RelayDeviceEntity, {
                where: { learnerId: row.learnerId, status: In([...PAIRED_STATUSES]) },
            })
            if (paired >= limit) throw new RelayError({ code: RelayErrorCode.DeviceLimit })
            await manager.update(RelayPairCodeEntity, { id: row.id, usedAt: IsNull() }, { usedAt: now })
            await manager.insert(RelayDeviceEntity, {
                learnerId: row.learnerId,
                name,
                platform: kind,
                deviceCodeDigest: relayDigest(relaySecret()),
                userCode: userCodeOf(),
                status: "active",
                tokenDigest: relayDigest(deviceToken),
                createdAt: now,
                expiresAt: now,
                confirmedAt: now,
            })
        })
        return { deviceToken }
    }

    /**
     * Registers the base64 SPKI Ed25519 public key the device signs grading results with. The key is set once: the same key again
     * answers as done, a different one is RELAY_DEVICE_KEY_LOCKED (a new key needs a new pairing, which is a new device).
     */
    async registerKey(deviceId: string, publicKey: string): Promise<void> {
        if (!deviceKeyValid(publicKey)) throw new RelayError({ code: RelayErrorCode.DeviceKeyInvalid })
        const updated = await this.runDb(async () => {
            const res = await this.entityManager.update(
                RelayDeviceEntity,
                { deviceId, status: "active", publicKey: IsNull() },
                { publicKey },
            )
            return res.affected ?? 0
        })
        if (updated > 0) return
        const held = await this.runDb(() =>
            this.entityManager.findOne(RelayDeviceEntity, { where: { deviceId, status: "active" } }),
        )
        if (held?.publicKey === publicKey) return
        throw new RelayError({
            code: held === null ? RelayErrorCode.DeviceRevoked : RelayErrorCode.DeviceKeyLocked,
        })
    }

    /** Registers the device signing key and returns the registration receipt. */
    async registerKeyReceipt(deviceId: string, publicKey: string): Promise<RelayDeviceKeyReceipt> {
        await this.registerKey(deviceId, publicKey)
        return { registered: true }
    }

    /** The stored form of a typed user code; a code that cannot be one is not found. */
    private userCodeOrRefuse(userCode: string): string {
        const code = normalizedUserCode(userCode)
        if (code === null) throw new RelayError({ code: RelayErrorCode.CodeNotFound })
        return code
    }

    /** One device of the list, online only while its relay socket is open. */
    private deviceOf(row: RelayDeviceEntity, now: Date): RelayDevice {
        const lastSeen = row.lastSeenAt
        return {
            id: row.deviceId,
            name: row.name,
            platform: platformOf(row.platform) ?? "linux",
            pairedAt: (row.confirmedAt ?? now).toISOString(),
            lastSeenAt: lastSeen === null ? null : lastSeen.toISOString(),
            online: row.onlineSince !== null,
        }
    }

    /** Runs one database operation; a failed read or write answers the relay unavailable. */
    private runDb<T>(work: () => Promise<T>): Promise<T> {
        return work().catch((cause: unknown) => {
            throw new RelayError({ code: RelayErrorCode.Unavailable, cause })
        })
    }
}

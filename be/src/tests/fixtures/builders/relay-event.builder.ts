import type { EntityManager } from "typeorm"
import { relayEntities } from "@modules/domain/relay"
import { entityOf } from "./lesson.builder"

const RelayEventEntity = entityOf(relayEntities, "RelayEventEntity")

/** The paired device every stored event names. */
const DEVICE = "d0000000-0000-4000-8000-000000000001"

/** A check result a device uploaded, as career holds it. */
export interface StoredRelayResult {
    /** The id the device gave it. */
    readonly eventId: string
    /** The learner. */
    readonly learnerId: string
    /** The task of the manifest. */
    readonly taskId: string
    /** The check. */
    readonly checkId: string
    /** The slot. */
    readonly slot: string
    /** The tool or test, or null. */
    readonly ref: string | null
    /** Whether it passed. */
    readonly passed: boolean
    /** When the relay stored it, ISO 8601. */
    readonly at: string
}

/** Stores a check result in career without telling anybody, as it stood before the results travelled. */
export const persistRelayResult = async (manager: EntityManager | undefined, row: StoredRelayResult): Promise<void> => {
    const { at, ...result } = row
    await manager
        ?.createQueryBuilder(RelayEventEntity, "relay_events")
        .insert()
        .into(RelayEventEntity)
        .values({ ...result, deviceId: DEVICE, kind: "check.result", runId: "run-1", createdAt: new Date(at) })
        .execute()
}

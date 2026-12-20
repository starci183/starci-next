import type { RelayHarnessBuild, RelayLessonArchiveHead, RelayLessonEssentialSpec } from "@modules/domain/relay"
import type { StoredContentRef } from "@modules/integrations/object-storage"
import { isRecord } from "@modules/platform/primitives"

/** True when a stored build record has the shape the relay manifest builder reads (an id, a runtime and its stage list). */
export const isRelayHarnessBuild = (value: unknown): value is RelayHarnessBuild =>
    isRecord(value) &&
    typeof value["id"] === "string" &&
    isRecord(value["runtime"]) &&
    Array.isArray(value["keys"]) &&
    Array.isArray(value["stages"])

/** True when a stored Essentials definition has the lists the relay runs (opener, invariants, scenarios, challenges). */
export const isRelayLessonEssential = (value: unknown): value is RelayLessonEssentialSpec =>
    isRecord(value) &&
    Array.isArray(value["opener"]) &&
    Array.isArray(value["invariants"]) &&
    Array.isArray(value["scenarios"]) &&
    Array.isArray(value["challenges"])

/** A stored JSON document as an object, or null when it is another JSON value. */
export const recordOrNull = (document: unknown): Record<string, unknown> | null => (isRecord(document) ? document : null)

/** The claim check of a stored archive, or null when one of its columns is empty (the lesson ships none). */
export const archiveRefOf = (key: string | null, sha256: string | null, size: number | null): StoredContentRef | null =>
    key === null || sha256 === null || size === null ? null : { key, sha256, size }

/** The digest and size a manifest signs for a stored archive, or null when the lesson ships none. */
export const archiveHeadOf = (ref: StoredContentRef | null): RelayLessonArchiveHead | null =>
    ref === null ? null : { sha256: ref.sha256, size: ref.size }

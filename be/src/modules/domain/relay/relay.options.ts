import type { Abstract, Type } from "@nestjs/common"
import type { Secret } from "@modules/platform/config"
import type { RelayDisabledAccountsPort } from "./relay-disabled-accounts.port"
import type { RelayEntitlementPort } from "./relay-entitlement.port"
import type { RelayHarnessReaderPort } from "./relay-harness.port"
import type { RelayLabContractPort } from "./relay-lab-contract.port"
import type { RelayLessonContentPort } from "./relay-lesson.port"

/** Options of the relay capability: how long a pairing code lives and how many devices each plan may pair. */
export interface RelayOptions {
    /** Whether this capability is available app-wide. */
    readonly isGlobal?: boolean
    /** The class that answers the entitlement questions (Premium, readable Essentials parts) from the app's own database. */
    readonly entitlement: Type<RelayEntitlementPort>
    /** The provider, registered by the app, that answers whether an account is disabled from the app's own database. */
    readonly disabledAccounts: Abstract<RelayDisabledAccountsPort>
    /** The class that reads the harness builds and tarballs a paired device runs, from the app's own database. */
    readonly harness: Type<RelayHarnessReaderPort>
    /** The class that reads the runnable lessons and their tarballs a paired device runs, from the app's own database. */
    readonly lessons: Type<RelayLessonContentPort>
    /** The class that reads the labs of the courses, from the app's own database. */
    readonly labs: Type<RelayLabContractPort>
    /** The web page a learner confirms a pairing code on. */
    readonly verifyUrl: string
    /** How long a pairing code stays valid, in seconds. */
    readonly pairingTtlSeconds: number
    /** How many devices a Premium learner may pair at once (Q-R-2). */
    readonly premiumDeviceLimit: number
    /** How many devices a free learner may pair at once (Q-R-2). */
    readonly freeDeviceLimit: number
    /** The sealed Ed25519 PEM manifests are signed with, or null (development and test: a key made per process). */
    readonly manifestSigningKey: Secret | null
}

/** What `parseRelayConfig` reads from the environment; the entitlement, harness, lesson and lab classes are the app root's choice. */
export type RelayConfig = Omit<RelayOptions, "entitlement" | "disabledAccounts" | "harness" | "lessons" | "labs">

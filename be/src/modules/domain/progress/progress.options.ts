import type { Type } from "@nestjs/common"
import type { ProgressEntitlementsPort } from "./progress-entitlements.port"

/** Options of the progress capability. */
export interface ProgressOptions {
    /** Whether this capability is available app-wide. */
    readonly isGlobal?: boolean
    /** The entitlement port for the learner's plan: the read model of the app's own database that answers it. */
    readonly entitlement: Type<ProgressEntitlementsPort>
}

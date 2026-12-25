import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { HttpOptions } from "@modules/platform/http"
import type { PayosOptions } from "@modules/integrations/payos"
import type { SepayOptions } from "@modules/integrations/sepay"
import type { CommerceWorkerEnv } from "./commerce-worker.env"
import type { LoggingOptions } from "@modules/platform/logging"

/** Everything commerce-worker needs from its environment, parsed by `commerce-worker.env.ts` and handed to `AppModule.register`. */
export interface CommerceWorkerOptions {
    /** Where the lines of the log go. */
    readonly logging: LoggingOptions
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: HttpOptions
    /** The commerce database connection. */
    readonly database: DatabaseConnectionOptions
    /** Parsed BullMQ / Redis queue relay and worker settings. */
    readonly queue: CommerceWorkerEnv["queue"]
    /** Parsed fenced jobs runner settings. */
    readonly jobs: CommerceWorkerEnv["jobs"]
    /** Parsed NATS bus adapter and outbox relay settings. */
    readonly bus: CommerceWorkerEnv["bus"]
    /** The SePay channel, or null when this instance serves no SePay rail. */
    readonly sepay: SepayOptions | null
    /** The payOS channel, or null when this instance serves no payOS rail. */
    readonly payos: PayosOptions | null
    /** Parsed purchase settings: the provider return base. */
    readonly purchase: CommerceWorkerEnv["purchase"]
    /** Parsed entitlement settings: dev-grant switch and free Essentials parts. */
    readonly entitlement: CommerceWorkerEnv["entitlement"]
}

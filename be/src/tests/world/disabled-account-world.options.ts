import type { DynamicModule, Type } from "@nestjs/common"
import type { ModuleFactory } from "@starci/test-world"
import { CareerDisabledAccountsMessageModule } from "@features/reactors/career-disabled-accounts"
import { CommerceDisabledAccountsMessageModule } from "@features/reactors/commerce-disabled-accounts"
import { LearningDisabledAccountsMessageModule } from "@features/reactors/learning-disabled-accounts"
import { AccountStandingModule } from "@modules/domain/account-standing"
import { AppBusModule } from "@modules/integrations/bus"
import { CqrsModule } from "@modules/platform/cqrs"
import { entityManagerToken } from "@modules/platform/database"
import { CareerDisabledAccountsProjectionModule } from "@modules/projections/career-disabled-accounts"
import { CommerceDisabledAccountsProjectionModule } from "@modules/projections/commerce-disabled-accounts"
import { CoreDisabledAccountsProjectionModule } from "@modules/projections/core-disabled-accounts"
import { identityModules } from "./identity-world.options"
import { RedeliveringTransport } from "./project-streak-world.options"

/** Long enough that the relay never polls by itself inside a spec: a spec drains the outbox when it wants to. */
const NO_POLL_MS = 3_600_000

/** A service that only verifies tokens, and so keeps a copy of the disabled accounts. */
export type GuardedApi = "commerce-api" | "learning-api" | "career-api"

/** A service's copy of the disabled accounts and the reactor its worker hosts. */
interface DisabledAccountsCopy {
    readonly copy: ModuleFactory
    readonly reactor: Type<unknown> | DynamicModule
}

const COPY_OF: Readonly<Record<GuardedApi, DisabledAccountsCopy>> = {
    "commerce-api": { copy: () => CommerceDisabledAccountsProjectionModule.register({ isGlobal: true }), reactor: CommerceDisabledAccountsMessageModule },
    "learning-api": { copy: () => CoreDisabledAccountsProjectionModule.register({ isGlobal: true }), reactor: LearningDisabledAccountsMessageModule },
    "career-api": { copy: () => CareerDisabledAccountsProjectionModule.register({ isGlobal: true }), reactor: CareerDisabledAccountsMessageModule },
}

/** One world of a disabled account: the transport between identity and the service, and the modules to boot. */
export interface DisabledAccountWorld {
    /** The transport, which can deliver everything once more. */
    readonly transport: RedeliveringTransport
    /** The announcement, the identity outbox with the relay identity-worker runs, and the reactor of the service's worker. */
    readonly modules: ReadonlyArray<ModuleFactory>
}

/** The way of a disabled account from its announcement to the copy one service reads on every request. */
export const disabledAccountWorld = (api: GuardedApi): DisabledAccountWorld => {
    const transport = new RedeliveringTransport()
    const { copy, reactor } = COPY_OF[api]
    return {
        transport,
        modules: [
            ...identityModules,
            () => CqrsModule.register({ isGlobal: true }),
            () =>
                AppBusModule.register({
                    isGlobal: true,
                    outboxOnly: false,
                    schema: "identity",
                    connection: entityManagerToken("identity"),
                    adapter: { kind: "custom", transport },
                    pollIntervalMs: NO_POLL_MS,
                }),
            () => AccountStandingModule.register({ isGlobal: true }),
            copy,
            () => ("module" in reactor ? reactor : { module: reactor }),
        ],
    }
}

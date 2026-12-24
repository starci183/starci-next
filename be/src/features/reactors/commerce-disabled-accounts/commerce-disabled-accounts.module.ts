import { Module } from "@nestjs/common"
import { RecomputeCommerceDisabledAccountHandler } from "./application/recompute-disabled-account.handler"
import { ConfigurableModuleClass } from "./commerce-disabled-accounts.module-definition"

@Module({ providers: [RecomputeCommerceDisabledAccountHandler] })
/** Application module of the commerce-disabled-accounts reactor feature: the `commerce` database's copy of the disabled accounts, kept by commerce-worker. */
export class CommerceDisabledAccountsModule extends ConfigurableModuleClass {}

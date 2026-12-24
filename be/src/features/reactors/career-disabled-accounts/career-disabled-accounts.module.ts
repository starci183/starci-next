import { Module } from "@nestjs/common"
import { RecomputeCareerDisabledAccountHandler } from "./application/recompute-disabled-account.handler"
import { ConfigurableModuleClass } from "./career-disabled-accounts.module-definition"

@Module({ providers: [RecomputeCareerDisabledAccountHandler] })
/** Application module of the career-disabled-accounts reactor feature: the `career` database's copy of the disabled accounts, kept by career-worker. */
export class CareerDisabledAccountsModule extends ConfigurableModuleClass {}

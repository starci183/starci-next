import { Module } from "@nestjs/common"
import { RecomputeLearningDisabledAccountHandler } from "./application/recompute-disabled-account.handler"
import { ConfigurableModuleClass } from "./learning-disabled-accounts.module-definition"

@Module({ providers: [RecomputeLearningDisabledAccountHandler] })
/** Application module of the learning-disabled-accounts reactor feature: the `core` database's copy of the disabled accounts, kept by learning-worker. */
export class LearningDisabledAccountsModule extends ConfigurableModuleClass {}

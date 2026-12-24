import type { DynamicModule, Type } from "@nestjs/common"
import { CommerceDisabledAccountsMessageModule } from "@features/reactors/commerce-disabled-accounts"

/** The event reactors of commerce-worker: consumes `identity.account-disabled` to keep commerce's own copy of the disabled accounts. */
export const reactorsModules = (): Array<Type<unknown> | DynamicModule> => [CommerceDisabledAccountsMessageModule]

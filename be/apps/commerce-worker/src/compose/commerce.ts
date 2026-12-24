import type { DynamicModule } from "@nestjs/common"
import { ENTITLEMENT_ERROR_KINDS, ENTITLEMENT_MESSAGES, EntitlementModule } from "@modules/domain/entitlement"
import { PURCHASE_ERROR_KINDS, PURCHASE_MESSAGES, PurchaseModule } from "@modules/domain/purchase"
import { PAYOS_ERROR_KINDS, PAYOS_MESSAGES, PayosModule } from "@modules/integrations/payos"
import { SEPAY_ERROR_KINDS, SEPAY_MESSAGES, SepayModule } from "@modules/integrations/sepay"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CommerceDisabledAccountsProjectionModule } from "@modules/projections/commerce-disabled-accounts"
import type { CommerceWorkerOptions } from "../commerce-worker.options"

/** The commerce area of commerce-worker: Premium entitlements, purchases and the two payment rails. */
export const commerceModules = (options: CommerceWorkerOptions): Array<DynamicModule> => [
    PayosModule.register({ isGlobal: true, channel: options.payos }),
    SepayModule.register({ isGlobal: true, channel: options.sepay }),
    PurchaseModule.register({ isGlobal: true, ...options.purchase }),
    CommerceDisabledAccountsProjectionModule.register({ isGlobal: true }),
    EntitlementModule.register({ isGlobal: true, ...options.entitlement }),
]

/** The error kind tables of the commerce area. */
export const commerceAreaErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    ENTITLEMENT_ERROR_KINDS,
    PURCHASE_ERROR_KINDS,
    SEPAY_ERROR_KINDS,
    PAYOS_ERROR_KINDS,
]

/** The message bundles of the commerce area. */
export const commerceAreaMessages: ReadonlyArray<MessageBundle> = [
    ENTITLEMENT_MESSAGES,
    PURCHASE_MESSAGES,
    SEPAY_MESSAGES,
    PAYOS_MESSAGES,
]

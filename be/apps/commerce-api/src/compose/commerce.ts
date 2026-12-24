import type { DynamicModule } from "@nestjs/common"
import { ENTITLEMENT_ERROR_KINDS, ENTITLEMENT_MESSAGES, EntitlementModule } from "@modules/domain/entitlement"
import { PURCHASE_ERROR_KINDS, PURCHASE_MESSAGES, PurchaseModule } from "@modules/domain/purchase"
import { PAYOS_ERROR_KINDS, PAYOS_MESSAGES, PayosModule } from "@modules/integrations/payos"
import { SEPAY_ERROR_KINDS, SEPAY_MESSAGES, SepayModule } from "@modules/integrations/sepay"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CommerceDisabledAccountsProjectionModule } from "@modules/projections/commerce-disabled-accounts"
import type { CommerceApiOptions } from "../commerce-api.options"

/**
 * The commerce area of commerce-api: Premium entitlements, purchases and the two payment rails. A `null` channel still
 * composes the rail: every call refuses instead of trusting a channel nobody named.
 */
export const commerceModules = (options: CommerceApiOptions): Array<DynamicModule> => [
    CommerceDisabledAccountsProjectionModule.register({ isGlobal: true }),
    EntitlementModule.register({ isGlobal: true, ...options.entitlement }),
    PurchaseModule.register({ isGlobal: true, ...options.purchase }),
    SepayModule.register({ isGlobal: true, channel: options.sepay }),
    PayosModule.register({ isGlobal: true, channel: options.payos }),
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

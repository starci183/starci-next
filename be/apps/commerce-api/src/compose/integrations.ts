import type { DynamicModule } from "@nestjs/common"
import { AuthVerificationModule, IDENTITY_ERROR_KINDS, IDENTITY_MESSAGES } from "@modules/domain/auth-verification"
import { LivenessModule } from "@modules/domain/liveness"
import { PASSPORT_ERROR_KINDS, type VerifyAccessToken } from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CommerceDisabledAccountsProjection } from "@modules/projections/commerce-disabled-accounts"

/** The identity verification and liveness integrations of commerce-api (offline JWKS, no identity DB). */
export const integrationsModules = (verifyAccessToken: VerifyAccessToken): Array<DynamicModule> => [
    AuthVerificationModule.register({ isGlobal: true, verifyAccessToken, disabledAccounts: CommerceDisabledAccountsProjection }),
    LivenessModule.register({ isGlobal: true }),
]

/** The error kind tables of commerce-api's identity verification integrations. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
]

/** The message bundles of commerce-api's identity verification integrations. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = [IDENTITY_MESSAGES]

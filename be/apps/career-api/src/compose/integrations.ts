import type { DynamicModule } from "@nestjs/common"
import {
    AuthVerificationModule,
    IDENTITY_ERROR_KINDS,
    IDENTITY_MESSAGES,
    IdentityRolesService,
} from "@modules/domain/auth-verification"
import { LivenessModule } from "@modules/domain/liveness"
import { RelayCredentialAdapter } from "@modules/domain/relay"
import { AI_GATEWAY_ERROR_KINDS, AI_GATEWAY_MESSAGES, AiGatewayModule } from "@modules/integrations/ai-gateway"
import {
    IDENTITY_API_ERROR_KINDS,
    IDENTITY_API_MESSAGES,
    IdentityApiGatewayModule,
} from "@modules/integrations/identity-api"
import { createJwksVerifier } from "@modules/integrations/keycloak"
import {
    LEARNING_API_ERROR_KINDS,
    LEARNING_API_MESSAGES,
    LearningApiGatewayModule,
} from "@modules/integrations/learning-api"
import { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageModule } from "@modules/integrations/object-storage"
import { PASSPORT_ERROR_KINDS, PassportErrorCode } from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CareerDisabledAccountsProjection } from "@modules/projections/career-disabled-accounts"
import type { CareerApiOptions } from "../career-api.options"

/**
 * Integrations and auth verification for career-api: offline JWT verification via JWKS, the roles of a signer read from
 * identity-api, a learner's cases read from learning-api, relay device credential authentication, liveness probe, the AI gateway for project code reads, and the object
 * storage the relay reads the harness and lesson tarballs from.
 */
export const integrationsModules = (options: CareerApiOptions): Array<DynamicModule> => [
    IdentityApiGatewayModule.register({ ...options.identityApi, isGlobal: true }),
    LearningApiGatewayModule.register({ ...options.learningApi, isGlobal: true }),
    AuthVerificationModule.register({
        isGlobal: true,
        verifyAccessToken: createJwksVerifier(options.jwks, PassportErrorCode.AccessTokenInvalid),
        credentialAuthenticator: RelayCredentialAdapter,
        accountRolesReader: IdentityRolesService,
        disabledAccounts: CareerDisabledAccountsProjection,
    }),
    LivenessModule.register({ isGlobal: true }),
    AiGatewayModule.register({ isGlobal: true, gateway: options.aiGateway }),
    ObjectStorageModule.register({ ...options.objectStorage, isGlobal: true }),
]

/** The error kind tables of the career-api integrations and auth layer. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    IDENTITY_API_ERROR_KINDS,
    LEARNING_API_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
    AI_GATEWAY_ERROR_KINDS,
    OBJECT_STORAGE_ERROR_KINDS,
]

/** The message bundles of the career-api integrations and auth layer. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = [
    IDENTITY_MESSAGES,
    IDENTITY_API_MESSAGES,
    LEARNING_API_MESSAGES,
    AI_GATEWAY_MESSAGES,
]

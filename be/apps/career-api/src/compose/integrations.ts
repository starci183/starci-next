import type { DynamicModule } from "@nestjs/common"
import { AuthVerificationModule, IDENTITY_ERROR_KINDS, IDENTITY_MESSAGES } from "@modules/domain/auth-verification"
import { LivenessModule } from "@modules/domain/liveness"
import { RelayCredentialAdapter } from "@modules/domain/relay"
import { AI_GATEWAY_ERROR_KINDS, AI_GATEWAY_MESSAGES, AiGatewayModule } from "@modules/integrations/ai-gateway"
import { createJwksVerifier } from "@modules/integrations/keycloak"
import { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageModule } from "@modules/integrations/object-storage"
import { PASSPORT_ERROR_KINDS, PassportErrorCode } from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import type { CareerApiOptions } from "../career-api.options"

/**
 * Integrations and auth verification for career-api: offline JWT verification via JWKS, relay device credential
 * authentication, liveness probe, the AI gateway for project code reads, and the object storage the relay reads the harness and
 * lesson tarballs from.
 */
export const integrationsModules = (options: CareerApiOptions): Array<DynamicModule> => [
    AuthVerificationModule.register({
        isGlobal: true,
        verifyAccessToken: createJwksVerifier(options.jwks, PassportErrorCode.AccessTokenInvalid),
        credentialAuthenticator: RelayCredentialAdapter,
    }),
    LivenessModule.register({ isGlobal: true }),
    AiGatewayModule.register({ isGlobal: true, gateway: options.aiGateway }),
    ObjectStorageModule.register({ ...options.objectStorage, isGlobal: true }),
]

/** The error kind tables of the career-api integrations and auth layer. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
    AI_GATEWAY_ERROR_KINDS,
    OBJECT_STORAGE_ERROR_KINDS,
]

/** The message bundles of the career-api integrations and auth layer. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = [IDENTITY_MESSAGES, AI_GATEWAY_MESSAGES]

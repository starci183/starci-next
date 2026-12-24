import type { DynamicModule } from "@nestjs/common"
import {
    AuthVerificationModule,
    DeviceCredentialService,
    IDENTITY_ERROR_KINDS,
    IDENTITY_MESSAGES,
} from "@modules/domain/auth-verification"
import { LivenessModule } from "@modules/domain/liveness"
import { AI_GATEWAY_ERROR_KINDS, AI_GATEWAY_MESSAGES, AiGatewayModule } from "@modules/integrations/ai-gateway"
import { CAREER_API_ERROR_KINDS, CAREER_API_MESSAGES, CareerApiGatewayModule } from "@modules/integrations/career-api"
import { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageModule } from "@modules/integrations/object-storage"
import { PASSPORT_ERROR_KINDS, type VerifyAccessToken } from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CoreDisabledAccountsProjection } from "@modules/projections/core-disabled-accounts"
import type { LearningApiOptions } from "../learning-api.options"

/** The shared integrations of learning-api: offline JWKS verification, the paired devices, projects and experience career-api holds, liveness, AI coach pool, and object storage. */
export const integrationsModules = (
    options: LearningApiOptions,
    verifyAccessToken: VerifyAccessToken,
): Array<DynamicModule> => [
    CareerApiGatewayModule.register({ ...options.careerApi, isGlobal: true }),
    AuthVerificationModule.register({
        isGlobal: true,
        verifyAccessToken,
        credentialAuthenticator: DeviceCredentialService,
        disabledAccounts: CoreDisabledAccountsProjection,
    }),
    LivenessModule.register({ isGlobal: true }),
    AiGatewayModule.register({ isGlobal: true, gateway: options.aiGateway }),
    ObjectStorageModule.register({ ...options.objectStorage, isGlobal: true }),
]

/** The error kind tables of learning-api's integrations. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    CAREER_API_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
    AI_GATEWAY_ERROR_KINDS,
    OBJECT_STORAGE_ERROR_KINDS,
]

/** The message bundles of learning-api's integrations. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = [
    IDENTITY_MESSAGES,
    CAREER_API_MESSAGES,
    AI_GATEWAY_MESSAGES,
]

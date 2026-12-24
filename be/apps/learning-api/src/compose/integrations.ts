import type { DynamicModule } from "@nestjs/common"
import { AuthVerificationModule, IDENTITY_ERROR_KINDS, IDENTITY_MESSAGES } from "@modules/domain/auth-verification"
import { LivenessModule } from "@modules/domain/liveness"
import { AI_GATEWAY_ERROR_KINDS, AI_GATEWAY_MESSAGES, AiGatewayModule } from "@modules/integrations/ai-gateway"
import { CAREER_READS_ERROR_KINDS, CAREER_READS_MESSAGES, CareerReadsModule } from "@modules/integrations/career-reads"
import { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageModule } from "@modules/integrations/object-storage"
import { PASSPORT_ERROR_KINDS, type VerifyAccessToken } from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import type { LearningApiOptions } from "../learning-api.options"

/** The shared integrations of learning-api: offline JWKS verification, liveness, the reads of career-api, AI coach pool, and object storage. */
export const integrationsModules = (
    options: LearningApiOptions,
    verifyAccessToken: VerifyAccessToken,
): Array<DynamicModule> => [
    AuthVerificationModule.register({ isGlobal: true, verifyAccessToken }),
    LivenessModule.register({ isGlobal: true }),
    CareerReadsModule.register({ isGlobal: true, ...options.careerReads }),
    AiGatewayModule.register({ isGlobal: true, gateway: options.aiGateway }),
    ObjectStorageModule.register({ ...options.objectStorage, isGlobal: true }),
]

/** The error kind tables of learning-api's integrations. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
    CAREER_READS_ERROR_KINDS,
    AI_GATEWAY_ERROR_KINDS,
    OBJECT_STORAGE_ERROR_KINDS,
]

/** The message bundles of learning-api's integrations. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = [
    IDENTITY_MESSAGES,
    CAREER_READS_MESSAGES,
    AI_GATEWAY_MESSAGES,
]

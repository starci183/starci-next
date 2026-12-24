import type { DynamicModule } from "@nestjs/common"
import { IDENTITY_ERROR_KINDS, IDENTITY_MESSAGES, IdentityModule } from "@modules/domain/identity"
import { LivenessModule } from "@modules/domain/liveness"
import {
    ObjectStorageAvatarClient,
    PROFILE_ERROR_KINDS,
    PROFILE_MESSAGES,
    ProfileModule,
} from "@modules/domain/profile"
import { PASSPORT_ERROR_KINDS, type VerifyAccessToken } from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { ProfileExperienceProjection, ProfileExperienceProjectionModule } from "@modules/projections/profile-experience"
import type { IdentityApiOptions } from "../identity-api.options"

/** The identity area of identity-api: sign-in, session verification, learner profiles over the local read model of signed experience, and liveness. */
export const identityModules = (
    options: IdentityApiOptions,
    verifyAccessToken: VerifyAccessToken,
): Array<DynamicModule> => [
    IdentityModule.register({ isGlobal: true, verifyAccessToken }),
    ProfileExperienceProjectionModule.register({ isGlobal: true }),
    ProfileModule.register({
        isGlobal: true,
        ...options.profile,
        store: ObjectStorageAvatarClient,
        experience: ProfileExperienceProjection,
    }),
    LivenessModule.register({ isGlobal: true }),
]

/** The error kind tables of the identity area. */
export const identityAreaErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
    PROFILE_ERROR_KINDS,
]

/** The message bundles of the identity area. */
export const identityAreaMessages: ReadonlyArray<MessageBundle> = [IDENTITY_MESSAGES, PROFILE_MESSAGES]

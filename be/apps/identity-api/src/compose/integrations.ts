import type { DynamicModule, Provider } from "@nestjs/common"
import { MailModule } from "@modules/integrations/mail"
import { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageModule } from "@modules/integrations/object-storage"
import {
    OWN_TOKEN_VERIFIER,
    PASSPORT_AUTHENTICATOR,
    PASSPORT_OPTIONS,
    PassportModule,
    type VerifyAccessToken,
} from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import type { IdentityApiOptions } from "../identity-api.options"

/** The provider integrations of identity-api: passport token signing + JWKS, outgoing mail and avatar object storage. */
export const integrationsModules = (options: IdentityApiOptions): Array<DynamicModule> => [
    PassportModule.register({ ...options.passport, authenticator: PASSPORT_AUTHENTICATOR, isGlobal: true }),
    MailModule.register({ ...options.mail, isGlobal: true }),
    ObjectStorageModule.register({ ...options.objectStorage, isGlobal: true }),
]

/** The error kind tables of the identity-api integrations. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [OBJECT_STORAGE_ERROR_KINDS]

/** The message bundles of the identity-api integrations. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = []

/** The passport ports bound once for identity-api: its options and the verifier of its own access tokens. */
export const integrationsProviders = (
    options: IdentityApiOptions,
    verifyAccessToken: VerifyAccessToken,
): Array<Provider> => [
    { provide: PASSPORT_OPTIONS, useValue: options.passport },
    { provide: OWN_TOKEN_VERIFIER, useValue: verifyAccessToken },
]

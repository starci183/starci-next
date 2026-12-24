import { Module, type DynamicModule } from "@nestjs/common"
import type { ModuleFactory } from "@starci/test-world"
import { IDENTITY_MESSAGES, IdentityModule } from "@modules/domain/identity"
import {
    OWN_TOKEN_VERIFIER,
    PASSPORT_AUTHENTICATOR,
    PASSPORT_OPTIONS,
    PassportModule,
    passportKit,
    type PassportOptions,
} from "@modules/integrations/passport"
import { I18nModule } from "@modules/platform/i18n"
import { IdsModule } from "@modules/platform/ids"
import { mailModules } from "./mail-world.options"
import { passportOptionsOf } from "./test-apps.options"

@Module({})
/** The passport ports the app composition binds once (its options and the verifier of its own access tokens), global like the app's. */
class PassportPortsModule {
    /** Registers the ports over the options of the run. */
    static register(options: PassportOptions): DynamicModule {
        const providers = [
            { provide: PASSPORT_OPTIONS, useFactory: () => options },
            { provide: OWN_TOKEN_VERIFIER, useFactory: () => passportKit(options).verify },
        ]
        return {
            module: PassportPortsModule,
            global: true,
            providers,
            exports: providers.map((provider) => provider.provide),
        }
    }
}

/**
 * The modules of the identity worlds: the mail integration over the real mail sink, the ids the identity capability draws, the app's own
 * sign-in (passport) and the identity capability that answers it.
 */
export const identityModules: ReadonlyArray<ModuleFactory> = [
    ...mailModules,
    () => IdsModule.register({ isGlobal: true }),
    () => I18nModule.register({ isGlobal: true, bundles: [IDENTITY_MESSAGES] }),
    (w) => PassportPortsModule.register(passportOptionsOf(w)),
    (w) => PassportModule.register({ ...passportOptionsOf(w), authenticator: PASSPORT_AUTHENTICATOR, isGlobal: true }),
    (w) => IdentityModule.register({ isGlobal: true, verifyAccessToken: passportKit(passportOptionsOf(w)).verify }),
]

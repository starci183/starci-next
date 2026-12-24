import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import {
    ACCESS_TOKEN_VERIFIER,
    ACCOUNT_ROLES_READER,
    AuthGuard,
    CREDENTIAL_AUTHENTICATOR,
    CredentialGuard,
    DISABLED_ACCOUNTS,
    IdentityError,
    IdentityErrorCode,
} from "@modules/domain/identity"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./auth-verification.module-definition"

const failClosedCredentialProvider: Provider = {
    provide: CREDENTIAL_AUTHENTICATOR,
    useValue: {
        authenticate: () => Promise.reject(new IdentityError({ code: IdentityErrorCode.Unauthenticated })),
    },
}

@Module({})
/** Stateless auth verification for downstream service apps (offline JWKS and optional credential doors, zero DB entities). */
export class AuthVerificationModule extends ConfigurableModuleClass {
    /** Registers offline token verification, the app's disabled-accounts copy and default-deny guards without composing identity persistence. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const credentialProvider: Provider =
            options.credentialAuthenticator === undefined
                ? failClosedCredentialProvider
                : { provide: CREDENTIAL_AUTHENTICATOR, useClass: options.credentialAuthenticator }
        const rolesProviders: ReadonlyArray<Provider> =
            options.accountRolesReader === undefined
                ? []
                : [{ provide: ACCOUNT_ROLES_READER, useClass: options.accountRolesReader }]
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                { provide: ACCESS_TOKEN_VERIFIER, useValue: options.verifyAccessToken },
                credentialProvider,
                ...rolesProviders,
                { provide: DISABLED_ACCOUNTS, useExisting: options.disabledAccounts },
                CredentialGuard,
                AuthGuard,
            ],
            exports: [
                CredentialGuard,
                CREDENTIAL_AUTHENTICATOR,
                AuthGuard,
                ACCESS_TOKEN_VERIFIER,
                DISABLED_ACCOUNTS,
                ...(rolesProviders.length === 0 ? [] : [ACCOUNT_ROLES_READER]),
            ],
        }
    }
}

import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import {
    ACCESS_TOKEN_VERIFIER,
    ACCOUNT_STANDING,
    AuthGuard,
    CREDENTIAL_AUTHENTICATOR,
    CredentialGuard,
    IdentityError,
    IdentityErrorCode,
    TokenStandingService,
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
    /** Registers offline token verification and default-deny guards without composing identity persistence. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const credentialProvider: Provider =
            options.credentialAuthenticator === undefined
                ? failClosedCredentialProvider
                : { provide: CREDENTIAL_AUTHENTICATOR, useClass: options.credentialAuthenticator }
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                { provide: ACCESS_TOKEN_VERIFIER, useValue: options.verifyAccessToken },
                credentialProvider,
                { provide: ACCOUNT_STANDING, useClass: TokenStandingService },
                CredentialGuard,
                AuthGuard,
            ],
            exports: [CredentialGuard, CREDENTIAL_AUTHENTICATOR, AuthGuard, ACCESS_TOKEN_VERIFIER, ACCOUNT_STANDING],
        }
    }
}

import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import type { IdentityApiModuleOptions } from "./identity-api.options"
import type { IdentityApiGateway } from "./identity-api.port"

/** Injection token of the reads identity-api answers. */
export const IDENTITY_API_GATEWAY: unique symbol = Symbol("integrations.identity-api.gateway")

/** Injection token of the identity-api module options. */
export const IDENTITY_API_OPTIONS: unique symbol = Symbol("integrations.identity-api.options")

/** Injects the reads identity-api answers. Parameter type: IdentityApiGateway. */
export const InjectIdentityApiGateway = (): TypedParameterDecorator<IdentityApiGateway> =>
    injector<IdentityApiGateway>(IDENTITY_API_GATEWAY)

/** Injects the identity-api module options. Parameter type: IdentityApiModuleOptions. */
export const InjectIdentityApiOptions = (): TypedParameterDecorator<IdentityApiModuleOptions> =>
    injector<IdentityApiModuleOptions>(IDENTITY_API_OPTIONS)

/** Injects the bounded outbound HTTP port the platform provides. Parameter type: HttpClient. */
export const InjectIdentityApiHttp = (): TypedParameterDecorator<HttpClient> => injector<HttpClient>(HTTP_CLIENT)

import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import type { CareerApiModuleOptions } from "./career-api.options"
import type { CareerApiGateway } from "./career-api.port"

/** Injection token of the reads career-api answers. */
export const CAREER_API_GATEWAY: unique symbol = Symbol("integrations.career-api.gateway")

/** Injection token of the career-api module options. */
export const CAREER_API_OPTIONS: unique symbol = Symbol("integrations.career-api.options")

/** Injects the reads career-api answers. Parameter type: CareerApiGateway. */
export const InjectCareerApiGateway = (): TypedParameterDecorator<CareerApiGateway> =>
    injector<CareerApiGateway>(CAREER_API_GATEWAY)

/** Injects the career-api module options. Parameter type: CareerApiModuleOptions. */
export const InjectCareerApiOptions = (): TypedParameterDecorator<CareerApiModuleOptions> =>
    injector<CareerApiModuleOptions>(CAREER_API_OPTIONS)

/** Injects the bounded outbound HTTP port the platform provides. Parameter type: HttpClient. */
export const InjectCareerApiHttp = (): TypedParameterDecorator<HttpClient> => injector<HttpClient>(HTTP_CLIENT)

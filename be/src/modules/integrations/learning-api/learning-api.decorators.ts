import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import type { LearningApiModuleOptions } from "./learning-api.options"
import type { LearningApiGateway } from "./learning-api.port"

/** Injection token of the reads learning-api answers. */
export const LEARNING_API_GATEWAY: unique symbol = Symbol("integrations.learning-api.gateway")

/** Injection token of the learning-api module options. */
export const LEARNING_API_OPTIONS: unique symbol = Symbol("integrations.learning-api.options")

/** Injects the reads learning-api answers. Parameter type: LearningApiGateway. */
export const InjectLearningApiGateway = (): TypedParameterDecorator<LearningApiGateway> =>
    injector<LearningApiGateway>(LEARNING_API_GATEWAY)

/** Injects the learning-api module options. Parameter type: LearningApiModuleOptions. */
export const InjectLearningApiOptions = (): TypedParameterDecorator<LearningApiModuleOptions> =>
    injector<LearningApiModuleOptions>(LEARNING_API_OPTIONS)

/** Injects the bounded outbound HTTP port the platform provides. Parameter type: HttpClient. */
export const InjectLearningApiHttp = (): TypedParameterDecorator<HttpClient> => injector<HttpClient>(HTTP_CLIENT)

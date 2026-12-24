import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import type { CareerReadsOptions } from "./career-reads.options"
import type { CareerReadsGateway } from "./career-reads.port"

/** Injection token of the reads career-api answers. */
export const CAREER_READS_GATEWAY: unique symbol = Symbol("integrations.career-reads.gateway")

/** Injection token of the career-reads module options. */
export const CAREER_READS_OPTIONS: unique symbol = Symbol("integrations.career-reads.options")

/** Injects the reads career-api answers. Parameter type: CareerReadsGateway. */
export const InjectCareerReads = (): TypedParameterDecorator<CareerReadsGateway> =>
    injector<CareerReadsGateway>(CAREER_READS_GATEWAY)

/** Injects the career-reads module options. Parameter type: CareerReadsOptions. */
export const InjectCareerReadsOptions = (): TypedParameterDecorator<CareerReadsOptions> =>
    injector<CareerReadsOptions>(CAREER_READS_OPTIONS)

/** Injects the bounded outbound HTTP port the platform provides. Parameter type: HttpClient. */
export const InjectCareerReadsHttp = (): TypedParameterDecorator<HttpClient> => injector<HttpClient>(HTTP_CLIENT)

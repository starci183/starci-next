import type { Writable } from "node:stream"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { CorrelationRunner, Logger } from "./logging.port"

/** Token of the Logger port. */
export const LOGGER: unique symbol = Symbol("platform.logging.logger")

/** Injects the Logger port. Parameter type: Logger. */
export const InjectLogger = (): TypedParameterDecorator<Logger> => injector<Logger>(LOGGER)

/** Token of the CorrelationRunner port. */
export const CORRELATION_RUNNER: unique symbol = Symbol("platform.logging.correlation-runner")

/** Injects the CorrelationRunner port. Parameter type: CorrelationRunner. */
export const InjectCorrelationRunner = (): TypedParameterDecorator<CorrelationRunner> =>
    injector<CorrelationRunner>(CORRELATION_RUNNER)

/** Token of the stream info lines go to. */
export const LOG_OUT: unique symbol = Symbol("platform.logging.out")

/** Token of the stream warn and error lines go to. */
export const LOG_ERR: unique symbol = Symbol("platform.logging.err")

/** Injects the stream info lines go to. Parameter type: Writable. */
export const InjectLogOut = (): TypedParameterDecorator<Writable> => injector<Writable>(LOG_OUT)

/** Injects the stream warn and error lines go to. Parameter type: Writable. */
export const InjectLogErr = (): TypedParameterDecorator<Writable> => injector<Writable>(LOG_ERR)

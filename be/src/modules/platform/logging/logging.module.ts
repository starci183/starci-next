import { AsyncLocalStorage } from "node:async_hooks"
import { Module, type DynamicModule } from "@nestjs/common"
import { CLOCK, type Clock } from "@modules/platform/clock"
import type { CorrelationWork } from "./correlation.contracts"
import { createJsonLogger } from "./json-logger.service"
import { CORRELATION_RUNNER, LOGGER } from "./logging.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./logging.module-definition"
import type { CorrelationRunner } from "./logging.port"

const createCorrelationRunner = (): CorrelationRunner => {
    const storage = new AsyncLocalStorage<string>()
    return {
        run: <T>(correlationId: string, work: CorrelationWork<T>): T => storage.run(correlationId, work),
    }
}

@Module({})
/** Provides the Logger port as the JSON-lines adapter stamped by the Clock the app registers. */
export class LoggingModule extends ConfigurableModuleClass {
    /** Registers the capability once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                { provide: LOGGER, inject: [CLOCK], useFactory: (clock: Clock) => createJsonLogger(clock) },
                { provide: CORRELATION_RUNNER, useFactory: createCorrelationRunner },
            ],
            exports: [LOGGER, CORRELATION_RUNNER],
        }
    }
}

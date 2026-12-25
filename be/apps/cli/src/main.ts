import "reflect-metadata"
import { CommandFactory } from "nest-commander"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { SystemIdsService } from "@modules/platform/ids"
import {
    createCommandFailureHandler,
    createJsonLogger,
    createNestLogger,
    LoggingLogEvent,
    type Logger,
} from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readCliEnv } from "./cli.env"
import { createCliAppOptions } from "./cli.options"

/** The command line of the back end: reads the environment once and runs the command its arguments name (`cli migrate run`). */
const bootstrap = async (): Promise<void> => {
    const logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    await CommandFactory.run(AppModule.register(createCliAppOptions(readCliEnv(EnvSource.fromProcess()))), {
        logger: createNestLogger(logger, true),
        errorHandler: (error: Error) => {
            logger.error(LoggingLogEvent.StartupFailed, error, { service: "cli" })
            process.exit(1)
        },
        serviceErrorHandler: createCommandFailureHandler(logger),
    })
}

bootstrap().catch((error: unknown) => {
    const startupLog: Logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    startupLog.error(LoggingLogEvent.StartupFailed, error, {
        service: "cli",
    })
    process.exit(1)
})

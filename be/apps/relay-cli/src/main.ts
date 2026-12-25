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
import { createRelayCliAppOptions } from "./relay-cli.options"
import { readRelayCliEnv } from "./relay-cli.env"

/** The learner command line: reads the environment once and runs the command its arguments name (`starci-relay run <task>`). */
const bootstrap = async (): Promise<void> => {
    const logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    await CommandFactory.run(AppModule.register(createRelayCliAppOptions(readRelayCliEnv(EnvSource.fromProcess()))), {
        cliName: "starci-relay",
        logger: createNestLogger(logger, true),
        errorHandler: (error: Error) => {
            if ("exitCode" in error && typeof error.exitCode === "number") process.exit(error.exitCode)
            logger.error(LoggingLogEvent.StartupFailed, error, { service: "relay-cli" })
            process.exit(1)
        },
        serviceErrorHandler: createCommandFailureHandler(logger),
    })
}

bootstrap().catch((error: unknown) => {
    const startupLog: Logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    startupLog.error(LoggingLogEvent.StartupFailed, error, {
        service: "relay-cli",
    })
    process.exit(1)
})

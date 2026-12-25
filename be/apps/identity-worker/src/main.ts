import { NestFactory } from "@nestjs/core"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { SystemIdsService } from "@modules/platform/ids"
import { createJsonLogger, createNestLogger, LoggingLogEvent, type Logger } from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readIdentityWorkerEnv } from "./identity-worker.env"

/**
 * Reads the environment once, boots the headless identity-worker application context (identity outbox relay and consumers) and
 * stays alive until a shutdown signal. It has no port to probe: it logs that it started once every consumer subscribed, and exits when it
 * cannot.
 */
const bootstrap = async (): Promise<void> => {
    const logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    const options = readIdentityWorkerEnv(EnvSource.fromProcess())
    const app = await NestFactory.createApplicationContext(AppModule.register(options), {
        logger: createNestLogger(logger, true),
    })
    app.enableShutdownHooks()
    await app.init()
    logger.info(LoggingLogEvent.ServerStarted, { service: "identity-worker", keysToFill: options.keysToFill })
}

bootstrap().catch((error: unknown) => {
    const startupLog: Logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    startupLog.error(LoggingLogEvent.StartupFailed, error, {
        service: "identity-worker",
    })
    // Loops that already started would keep a worker alive that never came up; it has no port a probe could ask.
    process.exit(1)
})

import { NestFactory } from "@nestjs/core"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { SystemIdsService } from "@modules/platform/ids"
import { createJsonLogger, createNestLogger, LoggingLogEvent, type Logger } from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readCommerceWorkerEnv } from "./commerce-worker.env"

/**
 * Reads the environment once, boots the headless commerce-worker application context (queue relay, fenced jobs runner,
 * and commerce NATS outbox relay) and stays alive until a shutdown signal.
 */
const bootstrap = async (): Promise<void> => {
    const logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    const env = EnvSource.fromProcess()
    const options = readCommerceWorkerEnv(env)
    const app = await NestFactory.createApplicationContext(AppModule.register(options), {
        logger: createNestLogger(logger, true),
    })
    app.enableShutdownHooks()
    await app.init()
    logger.info(LoggingLogEvent.ServerStarted, { service: "commerce-worker", keysToFill: options.keysToFill })
}

bootstrap().catch((error: unknown) => {
    const startupLog: Logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    startupLog.error(LoggingLogEvent.StartupFailed, error, {
        service: "commerce-worker",
    })
    // Loops that already started would keep a worker alive that never came up; it has no port a probe could ask.
    process.exit(1)
})

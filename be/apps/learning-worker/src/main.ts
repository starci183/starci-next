import { NestFactory } from "@nestjs/core"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { SystemIdsService } from "@modules/platform/ids"
import { createJsonLogger, createNestLogger, LoggingLogEvent, type Logger } from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readLearningWorkerEnv } from "./learning-worker.env"

/**
 * Reads the environment once, composes the learning-worker application context (no HTTP listener), and runs queue relays,
 * durable jobs, and NATS event reactors until a shutdown signal.
 */
const bootstrap = async (): Promise<void> => {
    const logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    const env = EnvSource.fromProcess()
    const options = readLearningWorkerEnv(env)
    const app = await NestFactory.createApplicationContext(AppModule.register(options), {
        logger: createNestLogger(logger, true),
    })
    app.enableShutdownHooks()
    await app.init()
    logger.info(LoggingLogEvent.ServerStarted, {
        service: "learning-worker",
        keysToFill: options.keysToFill,
    })
}

bootstrap().catch((error: unknown) => {
    const startupLog: Logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    startupLog.error(LoggingLogEvent.StartupFailed, error, {
        service: "learning-worker",
    })
    // Loops that already started would keep a worker alive that never came up; it has no port a probe could ask.
    process.exit(1)
})

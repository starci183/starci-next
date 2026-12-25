import { NestFactory } from "@nestjs/core"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { SystemIdsService } from "@modules/platform/ids"
import { createJsonLogger, createNestLogger, LoggingLogEvent, type Logger } from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readCareerWorkerEnv } from "./career-worker.env"

/**
 * Reads the environment once, composes the career-worker application context (no HTTP listener), and runs queue relays,
 * durable jobs, and NATS event reactors until a shutdown signal.
 */
const bootstrap = async (): Promise<void> => {
    const logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    const env = EnvSource.fromProcess()
    const options = readCareerWorkerEnv(env)
    const app = await NestFactory.createApplicationContext(AppModule.register(options), {
        logger: createNestLogger(logger, true),
    })
    app.enableShutdownHooks()
    await app.init()
    logger.info(LoggingLogEvent.ServerStarted, {
        service: "career-worker",
        keysToFill: options.keysToFill,
    })
}

bootstrap().catch((error: unknown) => {
    const startupLog: Logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    startupLog.error(LoggingLogEvent.StartupFailed, error, {
        service: "career-worker",
    })
    // Loops that already started would keep a worker alive that never came up; it has no port a probe could ask.
    process.exit(1)
})

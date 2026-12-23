import { NestFactory } from "@nestjs/core"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { createJsonLogger, LoggingLogEvent } from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readLearningWorkerEnv } from "./learning-worker.env"

/**
 * Reads the environment once, composes the learning-worker application context (no HTTP listener), and runs queue relays,
 * durable jobs, and NATS event reactors until a shutdown signal.
 */
const bootstrap = async (): Promise<void> => {
    const env = EnvSource.fromProcess()
    const options = readLearningWorkerEnv(env)
    const app = await NestFactory.createApplicationContext(AppModule.register(options))
    app.enableShutdownHooks()
    await app.init()
    createJsonLogger(new SystemClockService()).info(LoggingLogEvent.ServerStarted, {
        service: "learning-worker",
        keysToFill: options.keysToFill,
    })
}

bootstrap().catch((error: unknown) => {
    createJsonLogger(new SystemClockService()).error(LoggingLogEvent.StartupFailed, error, {
        service: "learning-worker",
    })
    // Loops that already started would keep a worker alive that never came up; it has no port a probe could ask.
    process.exit(1)
})

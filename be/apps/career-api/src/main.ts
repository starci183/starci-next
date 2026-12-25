import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { SystemIdsService } from "@modules/platform/ids"
import { applyHttpSecurity, HTTP_JSON_BODY_LIMIT } from "@modules/platform/http-security"
import {
    applyCorrelation,
    createJsonLogger,
    createNestLogger,
    LoggingLogEvent,
    type Logger,
} from "@modules/platform/logging"
import { applyRealtime } from "@modules/platform/realtime"
import { AppModule } from "./app.module"
import { readCareerApiEnv } from "./career-api.env"

/**
 * Reads the environment once, composes the career-api app from the parsed options, and serves its HTTP/GraphQL doors and
 * the `/socket.io` device hub until a shutdown signal.
 */
const bootstrap = async (): Promise<void> => {
    const logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    const env = EnvSource.fromProcess()
    const options = readCareerApiEnv(env)
    const app = await NestFactory.create<NestExpressApplication>(AppModule.register(options), {
        rawBody: true,
        logger: createNestLogger(logger),
    })
    // First, so that every line a request writes, the guards' and the body parser's too, holds its id.
    applyCorrelation(app)
    app.useBodyParser("json", { limit: HTTP_JSON_BODY_LIMIT })
    // Two proxies stand before the API: the host edge, which names the visitor, and the ingress of the guest, which names the host.
    applyHttpSecurity(app, options.httpSecurity, { trustProxy: 2 })
    applyRealtime(app)
    app.enableShutdownHooks()
    await app.listen(options.server.port)
    logger.info(LoggingLogEvent.ServerStarted, {
        service: "career-api",
        port: options.server.port,
        keysToFill: options.keysToFill,
    })
}

bootstrap().catch((error: unknown) => {
    const startupLog: Logger = createJsonLogger(new SystemClockService(), new SystemIdsService())
    startupLog.error(LoggingLogEvent.StartupFailed, error, {
        service: "career-api",
    })
    process.exitCode = 1
})

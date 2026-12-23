import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { applyHttpSecurity, HTTP_JSON_BODY_LIMIT } from "@modules/platform/http-security"
import { createJsonLogger, LoggingLogEvent } from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readCommerceApiEnv } from "./commerce-api.env"

/**
 * Reads the environment once, composes the commerce-api app from the parsed options and serves its GraphQL and payment
 * webhook doors until a shutdown signal.
 */
const bootstrap = async (): Promise<void> => {
    const env = EnvSource.fromProcess()
    const options = readCommerceApiEnv(env)
    const app = await NestFactory.create<NestExpressApplication>(AppModule.register(options), { rawBody: true })
    app.useBodyParser("json", { limit: HTTP_JSON_BODY_LIMIT })
    // Two proxies stand before the API: the host edge, which names the visitor, and the ingress of the guest, which names the host.
    applyHttpSecurity(app, options.httpSecurity, { trustProxy: 2 })
    app.enableShutdownHooks()
    await app.listen(options.server.port)
    createJsonLogger(new SystemClockService()).info(LoggingLogEvent.ServerStarted, {
        service: "commerce-api",
        port: options.server.port,
        keysToFill: options.keysToFill,
    })
}

bootstrap().catch((error: unknown) => {
    createJsonLogger(new SystemClockService()).error(LoggingLogEvent.StartupFailed, error, {
        service: "commerce-api",
    })
    process.exitCode = 1
})

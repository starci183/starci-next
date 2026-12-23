import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { SystemClockService } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { applyHttpSecurity, HTTP_JSON_BODY_LIMIT } from "@modules/platform/http-security"
import { createJsonLogger, LoggingLogEvent } from "@modules/platform/logging"
import { AppModule } from "./app.module"
import { readIdentityApiEnv } from "./identity-api.env"

/**
 * Reads the environment once, composes the identity-api app from the parsed options and serves its HTTP and GraphQL
 * doors until a shutdown signal.
 */
const bootstrap = async (): Promise<void> => {
    const env = EnvSource.fromProcess()
    const options = readIdentityApiEnv(env)
    const app = await NestFactory.create<NestExpressApplication>(AppModule.register(options), { rawBody: true })
    app.useBodyParser("json", { limit: HTTP_JSON_BODY_LIMIT })
    // Two proxies stand before the API: the host edge, which names the visitor, and the ingress of the guest, which names the host.
    applyHttpSecurity(app, options.httpSecurity, { trustProxy: 2 })
    app.enableShutdownHooks()
    await app.listen(options.server.port)
    createJsonLogger(new SystemClockService()).info(LoggingLogEvent.ServerStarted, {
        service: "identity-api",
        port: options.server.port,
        keysToFill: options.keysToFill,
    })
}

bootstrap().catch((error: unknown) => {
    createJsonLogger(new SystemClockService()).error(LoggingLogEvent.StartupFailed, error, {
        service: "identity-api",
    })
    process.exitCode = 1
})

/**
 * The typed options the test world hands to the real apps, the migrate step and the platform base of a modules world: what the
 * `main.ts` of each app parses from the environment of a deployment, built from the wiring of the run. The databases are the real
 * ones the library runs; the migrate step is `migrate.ts`, which applies the same db files the harness applies.
 */
import type { DynamicModule } from "@nestjs/common"
import { generateKeyPairSync, randomBytes } from "node:crypto"
import type { WorldWiring } from "@starci/test-world"
import { AI_GATEWAY_KEY_ENV } from "@modules/integrations/ai-gateway"
import { parsePassportConfig, type PassportOptions } from "@modules/integrations/passport"
import { ClockModule } from "@modules/platform/clock"
import { EnvSource } from "@modules/platform/config"
import { DatabaseModule, type DatabaseConnectionOptions } from "@modules/platform/database"
import {
    CAREER_ENTITIES,
    COMMERCE_ENTITIES,
    CORE_ENTITIES,
    IDENTITY_ENTITIES,
} from "@modules/platform/database/entities"
import { parseHttpSecurityConfig, type HttpSecurityOptions } from "@modules/platform/http-security"
import { IdsModule } from "@modules/platform/ids"
import { LoggingModule } from "@modules/platform/logging"
import { RetryModule } from "@modules/platform/retry"
import { readCareerApiEnv } from "../../../apps/career-api/src/career-api.env"
import type { CareerApiOptions } from "../../../apps/career-api/src/career-api.options"
import { readCliEnv } from "../../../apps/cli/src/cli.env"
import { createCliAppOptions, type CliAppOptions } from "../../../apps/cli/src/cli.options"
import { readCommerceApiEnv } from "../../../apps/commerce-api/src/commerce-api.env"
import type { CommerceApiOptions } from "../../../apps/commerce-api/src/commerce-api.options"
import { readIdentityApiEnv } from "../../../apps/identity-api/src/identity-api.env"
import type { IdentityApiOptions } from "../../../apps/identity-api/src/identity-api.options"
import { readLearningApiEnv } from "../../../apps/learning-api/src/learning-api.env"
import type { LearningApiOptions } from "../../../apps/learning-api/src/learning-api.options"
import { WORLD_BUCKET } from "./object-storage-world.options"

/** The four API apps declared in the test world. */
export type WorldAppName = "identity-api" | "commerce-api" | "learning-api" | "career-api"

/** The wiring of the world: its four api apps and its database connections. */
export type AppWiring = WorldWiring<WorldAppName, "primary">

/** The one browser origin the apps of the world accept. */
export const ALLOWED_ORIGIN = "http://localhost:3000"

/** The signing key of the app's own access tokens, generated for the run so no key literal exists. */
const AUTH_JWT_PRIVATE_KEY = generateKeyPairSync("ed25519")
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString()

/** The SePay IPN secret key the commerce app of the world holds, generated for the run: a delivery proves itself with it in `x-secret-key`. */
export const SEPAY_IPN_SECRET: string = randomBytes(24).toString("base64url")

/** Where an app of the run is reached, or the issuer itself in a world that does not boot it. */
const originOf = (w: Pick<WorldWiring, "apps">, name: WorldAppName): string => w.apps[name]?.url ?? ALLOWED_ORIGIN

/** The environment a deployment hands every app of the run: its mode, its origin allowlist and the URL of every connection. */
const environmentOf = (w: AppWiring, extra: Readonly<Record<string, string>> = {}): EnvSource =>
    new EnvSource({
        NODE_ENV: "test",
        HTTP_SECURITY_ALLOWED_ORIGINS: [ALLOWED_ORIGIN, ...Object.values(w.apps).map((app) => app.url)].join(","),
        IDENTITY_DB_URL: w.db.primary.url,
        IDENTITY_DB_SCHEMA: "identity",
        COMMERCE_DB_URL: w.db.primary.url,
        COMMERCE_DB_SCHEMA: "commerce",
        CORE_DB_URL: w.db.primary.url,
        CORE_DB_SCHEMA: "public",
        CAREER_DB_URL: w.db.primary.url,
        CAREER_DB_SCHEMA: "career",
        MAIL_HOST: w.mail.host,
        MAIL_PORT: String(w.mail.port),
        MAIL_SECURITY: "none",
        MAIL_FROM: "no-reply@starci.test",
        MAIL_FROM_NAME: "StarCi",
        AUTH_JWT_ISSUER: ALLOWED_ORIGIN,
        // The deployment names the key address twice, as the apps read it: AUTH_JWKS_URL for commerce-api and learning-api, AUTH_JWKS_URI for career-api.
        AUTH_JWKS_URL: `${originOf(w, "identity-api")}/auth/jwks`,
        AUTH_JWKS_URI: `${originOf(w, "identity-api")}/auth/jwks`,
        CAREER_API_URL: originOf(w, "career-api"),
        LEARNING_API_URL: originOf(w, "learning-api"),
        AUTH_WEB_ORIGIN: ALLOWED_ORIGIN,
        AUTH_JWT_AUDIENCE: "starci-next",
        AUTH_JWT_KEY_ID: "world-1",
        AUTH_JWT_PRIVATE_KEY: AUTH_JWT_PRIVATE_KEY,
        STORAGE_ENDPOINT: w.minio.endpoint,
        STORAGE_REGION: "us-east-1",
        STORAGE_BUCKET: w.minio.bucket(WORLD_BUCKET),
        STORAGE_ACCESS_KEY_ID: w.minio.accessKey,
        STORAGE_SECRET_ACCESS_KEY: w.minio.secretKey,
        SEPAY_IPN_SECRET_KEY: SEPAY_IPN_SECRET,
        SEPAY_MERCHANT_ID: "SP-E2E-MERCHANT",
        SEPAY_SIGNING_SECRET_KEY: randomBytes(24).toString("base64url"),
        SEPAY_CHECKOUT_URL: "https://sandbox.pay.sepay.test/v1/checkout/init",
        [AI_GATEWAY_KEY_ENV]: randomBytes(24).toString("base64url"),
        AI_GATEWAY_BASE_URL: w.fake.openrouter?.url ?? "",
        PRACTICE_SUBMISSIONS_PER_MINUTE: "5",
        ...(w.fake.judge0 === undefined
            ? {}
            : { JUDGE0_BASE_URL: w.fake.judge0.url, JUDGE0_AUTH_TOKEN: w.fake.judge0.values.authToken ?? "" }),
        ...extra,
    })

/** The signing keys of the run under the name commerce-api and learning-api read them by: identity-api serves them. */
const jwksUrlOf = (w: AppWiring): string => `${w.apps["identity-api"]?.url ?? ALLOWED_ORIGIN}/auth/jwks`

/** The identity-api app (auth doors, JWKS, profile, roles), listening on its reserved world port. */
export const identityApiOptionsOf = (w: AppWiring): IdentityApiOptions =>
    readIdentityApiEnv(environmentOf(w, { PORT: String(w.apps["identity-api"].port) }))

/** The commerce-api app (premium checkout, plans, payment webhooks), listening on its reserved world port. */
export const commerceApiOptionsOf = (w: AppWiring): CommerceApiOptions =>
    readCommerceApiEnv(environmentOf(w, { PORT: String(w.apps["commerce-api"].port), AUTH_JWKS_URL: jwksUrlOf(w) }))

/** The learning-api app (courses, lessons, attempts, practice, review, streak, hub, mcp), listening on its reserved world port. */
export const learningApiOptionsOf = (w: AppWiring): LearningApiOptions =>
    readLearningApiEnv(environmentOf(w, { PORT: String(w.apps["learning-api"].port), AUTH_JWKS_URL: jwksUrlOf(w) }))

/** The career-api app (experience, CV, projects, harness, relay device socket), listening on its reserved world port with the memory hub. */
export const careerApiOptionsOf = (w: AppWiring): CareerApiOptions =>
    readCareerApiEnv(environmentOf(w, { PORT: String(w.apps["career-api"].port), REALTIME_HUB: "memory" }))

/** The environment any process of the back end can start with in the run: the real database, redis and storage, and the name of a NATS server. */
export const processEnvironmentOf = (w: AppWiring): EnvSource =>
    environmentOf(w, {
        PORT: "3000",
        REALTIME_HUB: "memory",
        QUEUE_REDIS_HOST: w.redis.host,
        QUEUE_REDIS_PORT: String(w.redis.port),
        QUEUE_REDIS_DB: String(w.redis.db),
        BUS_TRANSPORT: "nats",
        BUS_NATS_SERVERS: "nats://nats.test:4222",
    })

/** The origin allowlist and rate limits of the run, read the way the api apps read them. */
export const httpSecurityOf = (w: AppWiring): HttpSecurityOptions => parseHttpSecurityConfig(environmentOf(w))

/** The sign-in settings of the run, read the way the identity-api app reads them: its own issuer, the generated signing key and the world web origin. */
export const passportOptionsOf = (w: AppWiring): PassportOptions => parsePassportConfig(environmentOf(w))

/** The cli app over the run's databases, read the way its `main.ts` reads its environment. */
export const cliOptionsOf = (w: AppWiring): CliAppOptions => createCliAppOptions(readCliEnv(environmentOf(w)))

/** The platform base of a modules world: the clock, the ids, the timer, the logger and the database over the run's connections. */
export const platformBase = (w: AppWiring): ReadonlyArray<DynamicModule> => {
    const databases = cliOptionsOf(w).databases
    const connections = [databases.identity, databases.commerce, databases.core, databases.career].filter(
        (connection): connection is DatabaseConnectionOptions => connection !== undefined,
    )
    return [
        ClockModule.register({ isGlobal: true }),
        IdsModule.register({ isGlobal: true }),
        RetryModule.register({ isGlobal: true }),
        LoggingModule.register({ isGlobal: true }),
        DatabaseModule.register({
            isGlobal: true,
            connections,
            entitiesByConnection: [
                { name: "identity", entities: IDENTITY_ENTITIES },
                { name: "commerce", entities: COMMERCE_ENTITIES },
                { name: "core", entities: CORE_ENTITIES },
                { name: "career", entities: CAREER_ENTITIES },
            ],
        }),
    ]
}

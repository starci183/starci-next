import type { DynamicModule } from "@nestjs/common"
import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/career-api/src/app.module"
import { readCareerApiEnv } from "../../../../apps/career-api/src/career-api.env"

/** The root module `main.ts` of career-api boots, over the environment it is given. */
export const rootOf = (env: EnvSource): DynamicModule => AppModule.register(readCareerApiEnv(env))

/**
 * The root the server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from
 * the stub environment of `boot.env`, with database connections deferred until after composition.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readCareerApiEnv(EnvSource.fromProcess())
    const database = { ...options.database, manualInitialization: true }
    return Test.createTestingModule({ imports: [AppModule.register({ ...options, database })] }).compile()
}

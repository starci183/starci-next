import type { DynamicModule } from "@nestjs/common"
import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/learning-api/src/app.module"
import { readLearningApiEnv } from "../../../../apps/learning-api/src/learning-api.env"

/** The root module `main.ts` of learning-api boots, over the environment it is given. */
export const rootOf = (env: EnvSource): DynamicModule => AppModule.register(readLearningApiEnv(env))

/**
 * The root the server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from the
 * stub environment of `boot.env`, with database connections deferred until after composition. The check closes the context.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readLearningApiEnv(EnvSource.fromProcess())
    const database = { ...options.database, manualInitialization: true }
    return Test.createTestingModule({ imports: [AppModule.register({ ...options, database })] }).compile()
}

import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/learning-worker/src/app.module"
import { readLearningWorkerEnv } from "../../../../apps/learning-worker/src/learning-worker.env"

/**
 * The root the worker boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from
 * the stub environment of `boot.env`, with database connections deferred until after composition.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readLearningWorkerEnv(EnvSource.fromProcess())
    const database = { ...options.database, manualInitialization: true }
    return Test.createTestingModule({ imports: [AppModule.register({ ...options, database })] }).compile()
}

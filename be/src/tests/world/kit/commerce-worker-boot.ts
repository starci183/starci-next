import type { DynamicModule } from "@nestjs/common"
import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/commerce-worker/src/app.module"
import { readCommerceWorkerEnv } from "../../../../apps/commerce-worker/src/commerce-worker.env"

/** The root module `main.ts` of commerce-worker boots, over the environment it is given. */
export const rootOf = (env: EnvSource): DynamicModule => AppModule.register(readCommerceWorkerEnv(env))

/**
 * The root commerce-worker boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real
 * options read from the stub environment of `boot.env`, with database connections deferred until after composition.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readCommerceWorkerEnv(EnvSource.fromProcess())
    const database = { ...options.database, manualInitialization: true }
    return Test.createTestingModule({ imports: [AppModule.register({ ...options, database })] }).compile()
}

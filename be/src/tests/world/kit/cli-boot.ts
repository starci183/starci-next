import type { DynamicModule } from "@nestjs/common"
import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/cli/src/app.module"
import { readCliEnv } from "../../../../apps/cli/src/cli.env"
import { createCliAppOptions } from "../../../../apps/cli/src/cli.options"

/** The root module `main.ts` of cli boots, over the environment it is given. */
export const rootOf = (env: EnvSource): DynamicModule => AppModule.register(createCliAppOptions(readCliEnv(env)))

/**
 * The root every command boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from the stub
 * environment of `boot.env`, with database connections deferred until after composition. The check closes the context.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = createCliAppOptions(readCliEnv(EnvSource.fromProcess()))
    const databaseConnections = options.databaseConnections.map((connection) => ({ ...connection, manualInitialization: true }))
    return Test.createTestingModule({ imports: [AppModule.register({ ...options, databaseConnections })] }).compile()
}

import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/cli/src/app.module"
import { readCliEnv } from "../../../../apps/cli/src/cli.env"
import { createCliAppOptions } from "../../../../apps/cli/src/cli.options"
import { withDatabaseDoubles } from "./boot-infrastructure"

/**
 * The root every command boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from the stub
 * environment of `boot.env`, the database doubled so only the wiring is judged. The check closes the context.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = createCliAppOptions(readCliEnv(EnvSource.fromProcess()))
    const builder = Test.createTestingModule({ imports: [AppModule.register(options)] })
    return withDatabaseDoubles(builder, options.databaseConnections).compile()
}

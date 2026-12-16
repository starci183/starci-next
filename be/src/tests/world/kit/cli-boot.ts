import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { CORE_DATA_SOURCE } from "@modules/platform/database"
import { AppModule } from "../../../../apps/cli/src/app.module"
import { readCliEnv } from "../../../../apps/cli/src/cli.env"
import { createCliAppOptions } from "../../../../apps/cli/src/cli.options"

/**
 * The root every command boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from the stub
 * environment of `boot.env`, the database doubled so only the wiring is judged. The check closes the context.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(createCliAppOptions(readCliEnv(EnvSource.fromProcess())))],
    })
    builder.overrideProvider(CORE_DATA_SOURCE).useValue({ manager: {}, driver: {} })
    return builder.compile()
}

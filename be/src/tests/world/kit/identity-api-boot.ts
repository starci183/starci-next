import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/identity-api/src/app.module"
import { readIdentityApiEnv } from "../../../../apps/identity-api/src/identity-api.env"
import { withDatabaseDoubles } from "./boot-infrastructure"

/**
 * The root the identity-api server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real
 * options read from the stub environment of `boot.env`, with the database doubled so only the wiring is judged.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readIdentityApiEnv(EnvSource.fromProcess())
    const builder = Test.createTestingModule({ imports: [AppModule.register(options)] })
    return withDatabaseDoubles(builder, [options.database]).compile()
}

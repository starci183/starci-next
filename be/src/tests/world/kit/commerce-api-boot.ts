import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/commerce-api/src/app.module"
import { readCommerceApiEnv } from "../../../../apps/commerce-api/src/commerce-api.env"
import { withDatabaseDoubles } from "./boot-infrastructure"

/**
 * The root the commerce-api server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real
 * options read from the stub environment of `boot.env`, with the database doubled so only the wiring is judged.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readCommerceApiEnv(EnvSource.fromProcess())
    const builder = Test.createTestingModule({ imports: [AppModule.register(options)] })
    return withDatabaseDoubles(builder, [options.database]).compile()
}

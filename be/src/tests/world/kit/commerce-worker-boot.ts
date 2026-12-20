import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/commerce-worker/src/app.module"
import { readCommerceWorkerEnv } from "../../../../apps/commerce-worker/src/commerce-worker.env"
import { withDatabaseDoubles } from "./boot-infrastructure"

/**
 * The root commerce-worker boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real
 * options read from the stub environment of `boot.env`, with the database doubled so only the wiring is judged.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readCommerceWorkerEnv(EnvSource.fromProcess())
    const builder = Test.createTestingModule({ imports: [AppModule.register(options)] })
    return withDatabaseDoubles(builder, [options.database]).compile()
}

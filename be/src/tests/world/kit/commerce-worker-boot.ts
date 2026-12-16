import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { DATABASE_PROBE, entityManagerToken } from "@modules/platform/database"
import { AppModule } from "../../../../apps/commerce-worker/src/app.module"
import { readCommerceWorkerEnv } from "../../../../apps/commerce-worker/src/commerce-worker.env"

/**
 * The root commerce-worker boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real
 * options read from the stub environment of `boot.env`, with the database doubled so only the wiring is judged.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(readCommerceWorkerEnv(EnvSource.fromProcess()))],
    })
    builder.overrideProvider(entityManagerToken("commerce")).useValue({ query: () => Promise.resolve([]) })
    builder.overrideProvider(DATABASE_PROBE).useValue({ check: () => Promise.resolve(true) })
    return builder.compile()
}

import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { DATABASE_PROBE, entityManagerToken } from "@modules/platform/database"
import { AppModule } from "../../../../apps/commerce-api/src/app.module"
import { readCommerceApiEnv } from "../../../../apps/commerce-api/src/commerce-api.env"

/**
 * The root the commerce-api server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real
 * options read from the stub environment of `boot.env`, with the database doubled so only the wiring is judged.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(readCommerceApiEnv(EnvSource.fromProcess()))],
    })
    builder.overrideProvider(entityManagerToken("commerce")).useValue({ query: () => Promise.resolve([]) })
    builder.overrideProvider(DATABASE_PROBE).useValue({ check: () => Promise.resolve(true) })
    return builder.compile()
}

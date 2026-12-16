import { Test, type TestingModule } from "@nestjs/testing"
import { ACCESS_TOKEN_VERIFIER } from "@modules/domain/identity"
import { OBJECT_STORAGE } from "@modules/integrations/object-storage"
import { EnvSource } from "@modules/platform/config"
import { CORE_DATA_SOURCE } from "@modules/platform/database"
import { AppModule } from "./app.module"
import { readLearningApiEnv } from "./learning-api.env"

/**
 * The root the server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from the
 * stub environment of `boot.env`, with infrastructure doubled so only the wiring is judged. The check closes the context.
 */
export const bootRoot = async (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(readLearningApiEnv(EnvSource.fromProcess()))],
    })
    builder.overrideProvider(CORE_DATA_SOURCE as never).useValue({ manager: {}, driver: {} })
    builder.overrideProvider(OBJECT_STORAGE as never).useValue({})
    builder.overrideProvider(ACCESS_TOKEN_VERIFIER as never).useValue(() => ({ ok: false }))
    return builder.compile()
}

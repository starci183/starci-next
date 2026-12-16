import { Test, type TestingModule } from "@nestjs/testing"
import { ACCESS_TOKEN_VERIFIER } from "@modules/domain/identity"
import { OBJECT_STORAGE } from "@modules/integrations/object-storage"
import { EnvSource } from "@modules/platform/config"
import { CORE_DATA_SOURCE } from "@modules/platform/database"
import { AppModule } from "../../../../apps/learning-api/src/app.module"
import { readLearningApiEnv } from "../../../../apps/learning-api/src/learning-api.env"

/**
 * The root the server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from the
 * stub environment of `boot.env`, with infrastructure doubled so only the wiring is judged. The check closes the context.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(readLearningApiEnv(EnvSource.fromProcess()))],
    })
    builder.overrideProvider(CORE_DATA_SOURCE).useValue({ manager: {}, driver: {} })
    builder.overrideProvider(OBJECT_STORAGE).useValue({})
    builder.overrideProvider(ACCESS_TOKEN_VERIFIER).useValue(() => ({ ok: false }))
    return builder.compile()
}

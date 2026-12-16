import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { CAREER_DATA_SOURCE } from "@modules/platform/database"
import { ACCESS_TOKEN_VERIFIER } from "@modules/domain/identity"
import { AppModule } from "./app.module"
import { readCareerApiEnv } from "./career-api.env"

/**
 * The root the server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from
 * the stub environment of `boot.env`, with infrastructure tokens doubled so only the wiring is judged.
 */
export const bootRoot = async (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(readCareerApiEnv(EnvSource.fromProcess()))],
    })
    builder.overrideProvider(CAREER_DATA_SOURCE as never).useValue({ manager: {}, driver: {} })
    builder.overrideProvider(ACCESS_TOKEN_VERIFIER as never).useValue(() => ({ ok: false }))
    return builder.compile()
}

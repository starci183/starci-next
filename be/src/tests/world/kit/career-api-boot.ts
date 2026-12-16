import { Test, type TestingModule } from "@nestjs/testing"
import { ACCESS_TOKEN_VERIFIER } from "@modules/domain/identity"
import { EnvSource } from "@modules/platform/config"
import { CAREER_DATA_SOURCE } from "@modules/platform/database"
import { AppModule } from "../../../../apps/career-api/src/app.module"
import { readCareerApiEnv } from "../../../../apps/career-api/src/career-api.env"

/**
 * The root the server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from
 * the stub environment of `boot.env`, with infrastructure tokens doubled so only the wiring is judged.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(readCareerApiEnv(EnvSource.fromProcess()))],
    })
    builder.overrideProvider(CAREER_DATA_SOURCE).useValue({ manager: {}, driver: {} })
    builder.overrideProvider(ACCESS_TOKEN_VERIFIER).useValue(() => ({ ok: false }))
    return builder.compile()
}

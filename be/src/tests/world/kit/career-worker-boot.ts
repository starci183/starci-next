import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { CAREER_DATA_SOURCE } from "@modules/platform/database"
import { AppModule } from "../../../../apps/career-worker/src/app.module"
import { readCareerWorkerEnv } from "../../../../apps/career-worker/src/career-worker.env"

/**
 * The root the worker boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from
 * the stub environment of `boot.env`, with infrastructure tokens doubled so only the wiring is judged.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const builder = Test.createTestingModule({
        imports: [AppModule.register(readCareerWorkerEnv(EnvSource.fromProcess()))],
    })
    builder.overrideProvider(CAREER_DATA_SOURCE).useValue({ manager: {}, driver: {} })
    return builder.compile()
}

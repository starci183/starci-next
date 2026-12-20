import { Test, type TestingModule } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/learning-api/src/app.module"
import { readLearningApiEnv } from "../../../../apps/learning-api/src/learning-api.env"
import { withDatabaseDoubles } from "./boot-infrastructure"

/**
 * The root the server boots, composed by `starci app check` (hfs.json sides.be.apps[].boot, R448): the real options read from the
 * stub environment of `boot.env`, with infrastructure doubled so only the wiring is judged. The check closes the context.
 */
export const bootRoot = (): Promise<TestingModule> => {
    const options = readLearningApiEnv(EnvSource.fromProcess())
    const builder = Test.createTestingModule({ imports: [AppModule.register(options)] })
    return withDatabaseDoubles(builder, [options.database]).compile()
}

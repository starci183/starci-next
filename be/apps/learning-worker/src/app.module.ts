import { Module, type DynamicModule } from "@nestjs/common"
import { learningModules } from "./compose/learning"
import { platformModules } from "./compose/platform"
import { reactorsModules } from "./compose/reactors"
import type { LearningWorkerOptions } from "./learning-worker.options"

@Module({})
/** Composition root of learning-worker: platform runners, learning capabilities, and event bus reactors. */
export class AppModule {
    /** Builds the worker module from options parsed once at boot; nothing here reads the environment. */
    static register(options: LearningWorkerOptions): DynamicModule {
        return {
            module: AppModule,
            imports: [...platformModules(options), ...learningModules(), ...reactorsModules()],
        }
    }
}

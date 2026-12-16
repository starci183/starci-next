import { Module, type DynamicModule } from "@nestjs/common"
import { platformModules } from "./compose/platform"
import { careerModules } from "./compose/career"
import { reactorsModules } from "./compose/reactors"
import type { CareerWorkerOptions } from "./career-worker.options"

@Module({})
/** Composition root of the career-worker app: platform runners, career domain capabilities, and `learning.*` event reactors. */
export class AppModule {
    /** Builds the worker module from options parsed once at boot; nothing here reads the environment. */
    static register(options: CareerWorkerOptions): DynamicModule {
        return {
            module: AppModule,
            imports: [...platformModules(options), ...careerModules(options), ...reactorsModules()],
        }
    }
}

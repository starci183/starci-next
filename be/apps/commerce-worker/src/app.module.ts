import { Module, type DynamicModule } from "@nestjs/common"
import { commerceModules } from "./compose/commerce"
import { platformModules } from "./compose/platform"
import { reactorsModules } from "./compose/reactors"
import type { CommerceWorkerOptions } from "./commerce-worker.options"

@Module({})
/** Composition root of the commerce-worker microservice: runs queue workers, fenced jobs and the commerce NATS outbox relay, and consumes the disabled accounts. */
export class AppModule {
    /** Builds the module from options parsed once at boot; nothing here reads the environment. */
    static register(options: CommerceWorkerOptions): DynamicModule {
        return {
            module: AppModule,
            imports: [...platformModules(options), ...commerceModules(options), ...reactorsModules()],
        }
    }
}

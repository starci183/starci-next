import { Module, type DynamicModule } from "@nestjs/common"
import { platformModules } from "./compose/platform"
import { reactorsModules } from "./compose/reactors"
import type { IdentityWorkerOptions } from "./identity-worker.options"

@Module({})
/** Composition root of the identity-worker microservice: relays the identity outbox and keeps the read models of the identity database current. */
export class AppModule {
    /** Builds the module from options parsed once at boot; nothing here reads the environment. */
    static register(options: IdentityWorkerOptions): DynamicModule {
        return {
            module: AppModule,
            imports: [...platformModules(options), ...reactorsModules()],
        }
    }
}

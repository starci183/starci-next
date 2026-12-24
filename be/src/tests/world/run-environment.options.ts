import type { DynamicModule } from "@nestjs/common"
import { EnvSource } from "@modules/platform/config"
import { LoggingModule } from "@modules/platform/logging"
import { processEnvironmentOf, type AppWiring } from "./test-apps.options"

/** The environment a process beside the world starts with, known once the world has booted. */
export interface RunEnvironment {
    /** Belongs into the modules of the world; it takes the wiring from the boot. */
    readonly module: (w: AppWiring) => DynamicModule
    /** The environment; empty before the boot, so an early start is refused for a missing key. */
    readonly current: () => EnvSource
}

/** Keeps the environment of a run for the processes a spec starts by itself. */
export const runEnvironment = (): RunEnvironment => {
    let environment = new EnvSource({})
    return {
        module: (w) => {
            environment = processEnvironmentOf(w)
            return LoggingModule.register({})
        },
        current: () => environment,
    }
}

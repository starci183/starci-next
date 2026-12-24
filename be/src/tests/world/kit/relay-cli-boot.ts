import type { DynamicModule } from "@nestjs/common"
import type { EnvSource } from "@modules/platform/config"
import { AppModule } from "../../../../apps/relay-cli/src/app.module"
import { readRelayCliEnv } from "../../../../apps/relay-cli/src/relay-cli.env"
import { createRelayCliAppOptions } from "../../../../apps/relay-cli/src/relay-cli.options"

/** The root module `main.ts` of relay-cli boots, over the environment it is given. */
export const rootOf = (env: EnvSource): DynamicModule => AppModule.register(createRelayCliAppOptions(readRelayCliEnv(env)))

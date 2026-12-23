import { type EnvSource, isPlaceholder } from "@modules/platform/config"
import { AI_GATEWAY_KEY_ENV } from "./ai-gateway.config"

/** The name, never the value, of the gateway's upstream key while it still holds a stand-in; empty otherwise. */
export const aiGatewayPlaceholderKeys = (env: EnvSource): ReadonlyArray<string> =>
    isPlaceholder(env, AI_GATEWAY_KEY_ENV) ? [AI_GATEWAY_KEY_ENV] : []

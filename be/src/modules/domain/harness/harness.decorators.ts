import type { GithubKeysHttp } from "@modules/integrations/github-oidc"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import { HTTP_CLIENT } from "@modules/platform/http"
import type { HarnessOptions } from "./harness.options"

/** Injection token of the options of the harness capability. */
export const HARNESS_OPTIONS: unique symbol = Symbol("domain.harness.options")

/** Injects the options of the harness capability. Parameter type: HarnessOptions. */
export const InjectHarnessOptions = (): TypedParameterDecorator<HarnessOptions> =>
    injector<HarnessOptions>(HARNESS_OPTIONS)

/** Injects the HTTP client that reads GitHub's signing keys. Parameter type: GithubKeysHttp. */
export const InjectHarnessHttp = (): TypedParameterDecorator<GithubKeysHttp> => injector<GithubKeysHttp>(HTTP_CLIENT)

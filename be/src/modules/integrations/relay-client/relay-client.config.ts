import type { EnvSource } from "@modules/platform/config"

/** The StarCi Next production origin the CLI talks to when nothing else is configured: the app host, which also routes the relay (/api, /graphql, /socket.io) to the core api and serves the pairing page (/devices). */
export const DEFAULT_BASE_URL = "https://next.starci.org"

/** What the CLI keeps between runs: where StarCi is and, once paired, this device's token. */
export interface CliConfig {
    /** The StarCi app origin (doors under /api, the relay under /relay). */
    readonly baseUrl: string
    /** This device's bearer token, once paired. */
    readonly deviceToken?: string
}

/** The environment the CLI reads its settings from. */
export interface ConfigEnv {
    /** `STARCI_NEXT_HOME`: the folder of the config file; defaults to `~/.starci-next`. */
    readonly STARCI_NEXT_HOME?: string | undefined
    /** `STARCI_NEXT_URL`: the StarCi app origin; overrides the stored one. */
    readonly STARCI_NEXT_URL?: string | undefined
    /** `STARCI_NEXT_MANIFEST_KEY`: the SPKI PEM of the StarCi key manifests are verified with. */
    readonly STARCI_NEXT_MANIFEST_KEY?: string | undefined
    /** `STARCI_NEXT_DATA_DIR`: a checkout of starci-next-data, where `init` reads the kit instead of asking StarCi, when `--from` is not given. */
    readonly STARCI_NEXT_DATA_DIR?: string | undefined
    /** `STARCI_NEXT_CLAUDE_BIN`: the claude program the harness trial runs; `claude` when absent. */
    readonly STARCI_NEXT_CLAUDE_BIN?: string | undefined
    /** `STARCI_NEXT_CODEX_BIN`: the codex program the harness trial runs; `codex` when absent. */
    readonly STARCI_NEXT_CODEX_BIN?: string | undefined
    /** Windows `APPDATA` directory used by `install-service`. */
    readonly APPDATA?: string | undefined
    /** Lookup for a named environment variable from the app's `EnvSource`. */
    readonly readEnv?: (name: string) => string | undefined
}

/** Reads the learner CLI settings of an environment source: all optional, so a bare machine runs with the defaults. */
export const parseRelayClientConfig = (env: EnvSource): ConfigEnv => ({
    STARCI_NEXT_HOME: env.optional("STARCI_NEXT_HOME"),
    STARCI_NEXT_URL: env.optional("STARCI_NEXT_URL"),
    STARCI_NEXT_MANIFEST_KEY: env.optional("STARCI_NEXT_MANIFEST_KEY"),
    STARCI_NEXT_DATA_DIR: env.optional("STARCI_NEXT_DATA_DIR"),
    STARCI_NEXT_CLAUDE_BIN: env.optional("STARCI_NEXT_CLAUDE_BIN"),
    STARCI_NEXT_CODEX_BIN: env.optional("STARCI_NEXT_CODEX_BIN"),
    APPDATA: env.optional("APPDATA"),
    readEnv: (name: string): string | undefined => env.optional(name),
})

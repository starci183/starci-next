import type { EnvSource } from "@modules/platform/config"
import type { QdrantConfig } from "@modules/integrations/qdrant"
import type { McpOptions } from "./mcp.options"

/** The default number of access tokens one learner holds. */
const TOKEN_LIMIT = 5
/** The default local embedding model. */
const EMBED_MODEL = "qwen3-embedding:8b"
/** The default Qdrant collection of the semantic index. */
const QDRANT_COLLECTION = "starci-next"
/** The default Qdrant timeout in milliseconds. */
const QDRANT_TIMEOUT_MS = 5000

/** Parsed MCP options without the module-level `isGlobal` flag and the disabled-accounts provider the app root names. */
export type McpConfig = Omit<McpOptions, "isGlobal" | "disabledAccounts">

const qdrantConfigOf = (env: EnvSource): QdrantConfig | null =>
    env.has("QDRANT_URL")
        ? {
              url: env.url("QDRANT_URL").replace(/\/$/u, ""),
              apiKey: env.has("QDRANT_API_KEY") ? env.secret("QDRANT_API_KEY") : null,
              timeoutMs: env.duration("QDRANT_TIMEOUT", QDRANT_TIMEOUT_MS),
              collection: env.optional("QDRANT_COLLECTION") ?? QDRANT_COLLECTION,
              dimensions: env.int("QDRANT_VECTOR_SIZE"),
          }
        : null

/**
 * Reads the mcp tunables: `MCP_TOKEN_LIMIT` (default 5),
 * `MCP_PUBLIC_URL` (the address learners paste into Claude or ChatGPT, optional), the local embedder: `MCP_EMBED_URL`
 * (the OpenAI-compatible address, `https://embed.starci.org/v1` for the shared host service; semantic search is off when it is
 * unset) with `AI_API_KEY` (its token, sealed, optional for a keyless server) and `MCP_EMBED_MODEL`, and the
 * Qdrant service (`QDRANT_URL` with `QDRANT_VECTOR_SIZE`; with none, semantic search is off).
 */
export const parseMcpConfig = (env: EnvSource): McpConfig => ({
    tokenLimit: env.int("MCP_TOKEN_LIMIT", TOKEN_LIMIT),
    publicUrl: env.optional("MCP_PUBLIC_URL") ?? null,
    embed: env.has("MCP_EMBED_URL")
        ? {
              url: env.url("MCP_EMBED_URL"),
              apiKey: env.has("AI_API_KEY") ? env.secret("AI_API_KEY") : null,
              model: env.optional("MCP_EMBED_MODEL") ?? EMBED_MODEL,
          }
        : null,
    qdrant: qdrantConfigOf(env),
})

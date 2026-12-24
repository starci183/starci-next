import { Injectable } from "@nestjs/common"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import type { McpVectorStore } from "./mcp-vector-store.port"

/** The failure every call of the unconfigured store answers; the index turns it into a keyword fallback. */
const failUnconfigured = (): Promise<never> =>
    Promise.reject(new McpError({ code: McpErrorCode.VectorStoreUnconfigured }))

@Injectable()
/** The store of an app that declares no Qdrant: semantic search is off, keywords answer, and nothing is written. */
export class McpUnconfiguredAdapter implements McpVectorStore {
    readonly isConfigured = false
    known: () => Promise<never> = failUnconfigured
    held: () => Promise<never> = failUnconfigured
    put: () => Promise<never> = failUnconfigured
    retag: () => Promise<never> = failUnconfigured
    nearest: () => Promise<never> = failUnconfigured
    prune: () => Promise<never> = failUnconfigured
}

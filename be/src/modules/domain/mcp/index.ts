/**
 * The mcp capability: the StarCi Next lesson companion for the learner's own Claude or ChatGPT.
 */
export { MCP_ERROR_KINDS } from "./errors/mcp.error"
export { MCP_MESSAGES } from "./messages/mcp.messages"
export { mcpEntities } from "./persistence/entities"
export { McpReindexService } from "./mcp-reindex.service"
export { McpModule } from "./mcp.module"
export { McpHttpService, type McpHttpCallParams, type McpHttpRefuseParams } from "./mcp-http.service"
export { McpTokenService } from "./mcp-token.service"
export { McpTutorService } from "./mcp-tutor.service"
export { parseMcpConfig } from "./mcp-config.mapper"
export type { McpConnectInfo, McpTokenIssued, McpTokenView } from "./mcp.contracts"
export type { Chunk } from "./mcp-embedding.policy"
export { MCP_EMBEDDER, type McpEmbedder } from "./mcp-embedder.port"
export { MCP_PAYLOAD_INDEXES, McpQdrantService } from "./mcp-qdrant.service"
export { MCP_VECTOR_STORE } from "./mcp-vector-store.port"
export { McpVectorService, type McpCorpus, type McpSemanticHits, type McpSyncOutcome } from "./mcp-vector.service"

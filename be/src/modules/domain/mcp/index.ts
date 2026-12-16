/**
 * The mcp capability: the StarCi Next lesson companion for the learner's own Claude or ChatGPT.
 */
export { MCP_ERROR_KINDS } from "./errors/mcp.error"
export { MCP_MESSAGES } from "./messages/mcp.messages"
export { mcpEntities } from "./persistence/entities"
export { McpIndexModule } from "./mcp-index.module"
export { McpReindexService } from "./mcp-reindex.service"
export { McpModule } from "./mcp.module"
export { McpHttpService, type McpHttpCallParams, type McpHttpRefuseParams } from "./mcp-http.service"
export { McpTokenService } from "./mcp-token.service"
export { McpTutorService } from "./mcp-tutor.service"
export { parseMcpConfig } from "./mcp-config.mapper"
export type { McpConnectInfo, McpTokenIssued, McpTokenView } from "./mcp.contracts"

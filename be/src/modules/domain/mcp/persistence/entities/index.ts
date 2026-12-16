import { McpTokenEntity } from "./mcp-token.entity"
import { McpVectorPointEntity } from "./mcp-vector-point.entity"

export { McpTokenEntity, McpVectorPointEntity }

/** The entities of the mcp capability, named in CORE_ENTITIES of platform/database/entities.ts. */
export const mcpEntities: ReadonlyArray<new () => object> = [McpTokenEntity, McpVectorPointEntity]

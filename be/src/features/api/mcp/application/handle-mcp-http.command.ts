import { Command } from "@nestjs/cqrs"
import type { McpHttpCallParams } from "@modules/domain/mcp"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Dispatches one stateless HTTP MCP JSON-RPC request. */
export class HandleMcpHttpCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<McpHttpCallParams>) {
        super()
    }
}

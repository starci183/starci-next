import { Command } from "@nestjs/cqrs"
import type { McpHttpRefuseParams } from "@modules/domain/mcp"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Dispatches a 405 Method Not Allowed reply on the stateless MCP endpoint. */
export class RefuseMcpMethodCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<McpHttpRefuseParams>) {
        super()
    }
}

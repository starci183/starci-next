import { CommandHandler } from "@nestjs/cqrs"
import { McpHttpService } from "@modules/domain/mcp"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { HandleMcpHttpCommand } from "./handle-mcp-http.command"

@CommandHandler(HandleMcpHttpCommand)
/** Hands a stateless HTTP MCP JSON-RPC request to the MCP HTTP service. */
export class HandleMcpHttpHandler extends ICQRSHandler<HandleMcpHttpCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly http: McpHttpService,
    ) {
        super(logger)
    }

    protected override process(command: HandleMcpHttpCommand): Promise<void> {
        return this.http.handleHttp(command.params.request)
    }
}

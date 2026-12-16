import { CommandHandler } from "@nestjs/cqrs"
import { McpHttpService } from "@modules/domain/mcp"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { RefuseMcpMethodCommand } from "./refuse-mcp-method.command"

@CommandHandler(RefuseMcpMethodCommand)
/** Hands a 405 Method Not Allowed response for the stateless MCP endpoint to the MCP HTTP service. */
export class RefuseMcpMethodHandler extends ICQRSHandler<RefuseMcpMethodCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly http: McpHttpService,
    ) {
        super(logger)
    }

    protected override process(command: RefuseMcpMethodCommand): Promise<void> {
        return this.http.refuseStatelessMethod(command.params.request)
    }
}

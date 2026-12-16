import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Req, Res } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { Request, Response } from "express"
import { Public, PublicReason } from "@modules/domain/identity"
import { InjectCommandBus } from "@modules/platform/cqrs"
import { RateLimit, RateTier } from "@modules/platform/http-security"
import { HandleMcpHttpCommand } from "../../application/handle-mcp-http.command"
import { RefuseMcpMethodCommand } from "../../application/refuse-mcp-method.command"

@Controller("mcp")
/**
 * POST /mcp, the remote MCP endpoint of the Claude or ChatGPT of one learner (Streamable HTTP, stateless: one server per
 * request). Every route dispatches through the command bus to `McpHttpService`.
 */
export class McpController {
    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Handles one JSON-RPC message of the MCP protocol for the learner of the token. */
    @Post()
    @HttpCode(HttpStatus.OK)
    @Public({ reason: PublicReason.AuthHandshake })
    @RateLimit(RateTier.Strict)
    handle(@Req() request: Request, @Res() response: Response): Promise<void> {
        return this.commandBus.execute(new HandleMcpHttpCommand({ request: { request, response, lessonId: null } }))
    }

    /**
     * POST /mcp/l/<lesson id>, the MCP of one lesson (`starci-<lesson id>` in the client config).
     */
    @Post("l/:lessonId")
    @HttpCode(HttpStatus.OK)
    @Public({ reason: PublicReason.AuthHandshake })
    @RateLimit(RateTier.Strict)
    handleLesson(
        @Param("lessonId") lessonId: string,
        @Req() request: Request,
        @Res() response: Response,
    ): Promise<void> {
        return this.commandBus.execute(new HandleMcpHttpCommand({ request: { request, response, lessonId } }))
    }

    /** There is no server-initiated stream: a GET is answered 405 so a client does not wait for one. */
    @Get()
    @Public({ reason: PublicReason.AuthHandshake })
    @RateLimit(RateTier.Strict)
    refuseStream(@Res() response: Response): Promise<void> {
        return this.commandBus.execute(new RefuseMcpMethodCommand({ request: { response } }))
    }

    /** There is no session to end. */
    @Delete()
    @Public({ reason: PublicReason.AuthHandshake })
    @RateLimit(RateTier.Strict)
    refuseEnd(@Res() response: Response): Promise<void> {
        return this.commandBus.execute(new RefuseMcpMethodCommand({ request: { response } }))
    }
}

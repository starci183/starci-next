import { Injectable } from "@nestjs/common"
import type { Request, Response } from "express"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import { isMcpLessonId, McpServerService } from "./mcp-server.service"
import { McpTokenService } from "./mcp-token.service"

/** The JSON-RPC answer of a method the stateless endpoint does not offer (no server stream, no session to end). */
const METHOD_NOT_ALLOWED = {
    jsonrpc: "2.0",
    error: { code: -32000, message: "Method not allowed: this endpoint is stateless, POST every request." },
    id: null,
} as const

/** Parameters for handling one stateless Streamable HTTP MCP request. */
export interface McpHttpCallParams {
    /** Incoming HTTP request. */
    readonly request: Request
    /** Outgoing HTTP response. */
    readonly response: Response
    /** Optional lesson id when invoked on `/mcp/l/:lessonId`. */
    readonly lessonId: string | null
}

/** Parameters for refusing an unsupported HTTP method on the stateless MCP endpoint. */
export interface McpHttpRefuseParams {
    /** Outgoing HTTP response. */
    readonly response: Response
}

@Injectable()
/**
 * Handles stateless Streamable HTTP MCP requests: authenticates the learner bearer token, builds the scoped MCP server, and serves JSON-RPC.
 */
export class McpHttpService {
    constructor(
        private readonly tokens: McpTokenService,
        private readonly servers: McpServerService,
    ) {}

    /** Proves the learner by the bearer token and answers one JSON-RPC message (optionally scoped to one lesson). */
    async handleHttp(params: McpHttpCallParams): Promise<void> {
        const { request, response, lessonId } = params
        if (lessonId !== null && !isMcpLessonId(lessonId)) {
            throw new McpError({ code: McpErrorCode.SourceUnavailable })
        }
        const learnerId = await this.tokens.authenticate(request.headers.authorization)
        const server = this.servers.create(learnerId, lessonId)
        const transport = new StreamableHTTPServerTransport({ enableJsonResponse: true })
        response.on("close", () => {
            void transport.close()
            void server.close()
        })
        await server.connect(transport)
        await transport.handleRequest(request, response, request.body)
    }

    /** Answers 405 Method Not Allowed for GET/DELETE on the stateless MCP endpoint. */
    refuseStatelessMethod(params: McpHttpRefuseParams): Promise<void> {
        params.response.status(405).header("Allow", "POST").json(METHOD_NOT_ALLOWED)
        return Promise.resolve()
    }
}

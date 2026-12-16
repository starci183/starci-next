import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import type { Response } from "express"
import { McpHttpService } from "./mcp-http.service"
import { McpServerService } from "./mcp-server.service"
import { McpTokenService } from "./mcp-token.service"

describe("McpHttpService", () => {
    it("refuses non-POST methods with 405 Method Not Allowed", async () => {
        const tokens = mock<McpTokenService>({})
        const servers = mock<McpServerService>({})
        const moduleRef = await Test.createTestingModule({
            providers: [
                McpHttpService,
                { provide: McpTokenService, useValue: tokens },
                { provide: McpServerService, useValue: servers },
            ],
        }).compile()
        const service = moduleRef.get(McpHttpService)
        let recordedStatus = 0
        let recordedAllow = ""
        let recordedBody: unknown = null
        const response: Response = mock<Response>()
        response.status = jest.fn((code: number) => {
            recordedStatus = code
            return response
        })
        response.header = jest.fn((_name: string | Record<string, string>, value?: string | ReadonlyArray<string>) => {
            if (typeof value === "string") recordedAllow = value
            return response
        })
        response.json = jest.fn((body: unknown) => {
            recordedBody = body
            return response
        })

        await service.refuseStatelessMethod({ response })

        expect(recordedStatus).toBe(405)
        expect(recordedAllow).toBe("POST")
        expect(recordedBody).toMatchObject({ jsonrpc: "2.0", id: null })
    })
})

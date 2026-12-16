import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { McpCli } from "./mcp.cli"

describe("McpCli", () => {
    it("delegates serving the lab MCP to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [McpCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(McpCli)

        await expect(
            command.run([], { concepts: command.parseConcepts("c.yaml"), dir: command.parseDir("./lab") }),
        ).resolves.toBeUndefined()
        expect(relay.mcp).toHaveBeenCalledWith({ concepts: "c.yaml", dir: "./lab" })
    })
})

import { Test } from "@nestjs/testing"
import { McpCli } from "./mcp.cli"

describe("McpCli", () => {
    it("shows the help of the group when no sub-command is named", async () => {
        const moduleRef = await Test.createTestingModule({ providers: [McpCli] }).compile()
        const group = moduleRef.get(McpCli)
        const help = jest.fn()
        Object.defineProperty(group, "command", { value: { help } })

        await expect(Promise.resolve(group.run())).resolves.toBeUndefined()

        expect(help).toHaveBeenCalledTimes(1)
    })
})

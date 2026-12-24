import { Test } from "@nestjs/testing"
import { McpErrorCode } from "./errors/mcp.error"
import { McpUnconfiguredAdapter } from "./mcp-unconfigured.adapter"

const build = async (): Promise<McpUnconfiguredAdapter> => {
    const moduleRef = await Test.createTestingModule({ providers: [McpUnconfiguredAdapter] }).compile()
    return moduleRef.get(McpUnconfiguredAdapter)
}

describe("McpUnconfiguredAdapter", () => {
    it("says it is not configured", async () => {
        expect((await build()).isConfigured).toBe(false)
    })

    it("refuses every store call with the unconfigured code so search falls back to keywords", async () => {
        const store = await build()
        const unconfigured = { code: McpErrorCode.VectorStoreUnconfigured }

        await expect(store.known()).rejects.toMatchObject(unconfigured)
        await expect(store.held()).rejects.toMatchObject(unconfigured)
        await expect(store.put()).rejects.toMatchObject(unconfigured)
        await expect(store.retag()).rejects.toMatchObject(unconfigured)
        await expect(store.nearest()).rejects.toMatchObject(unconfigured)
        await expect(store.prune()).rejects.toMatchObject(unconfigured)
    })
})

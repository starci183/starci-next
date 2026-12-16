import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { McpReindexService } from "@modules/domain/mcp"
import { ReindexMcpCli } from "./reindex.cli"

describe("ReindexMcpCli", () => {
    it("delegates to McpReindexService.reindexAll once", async () => {
        const reindex = mock<McpReindexService>()
        reindex.reindexAll.mockResolvedValue(undefined)
        const moduleRef = await Test.createTestingModule({
            providers: [ReindexMcpCli, { provide: McpReindexService, useValue: reindex }],
        }).compile()

        await expect(moduleRef.get(ReindexMcpCli).run()).resolves.toBeUndefined()

        expect(reindex.reindexAll).toHaveBeenCalledTimes(1)
    })
})

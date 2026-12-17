import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { MCP_SOURCE_TREE, type McpSourceTree } from "./mcp-source-tree.port"
import { McpSourceService } from "./mcp-source.service"

describe("McpSourceService", () => {
    it("reads, lists and searches readable files from the source tree", async () => {
        const trees = mock<McpSourceTree>({
            tree: jest.fn().mockResolvedValue({
                commit: "abc1234",
                files: [
                    { path: "src/app.ts", text: "export const token = 42\n" },
                    { path: ".env", text: "SECRET=1\n" },
                ],
                scenarios: [],
                invariants: [],
            }),
        })
        const moduleRef = await Test.createTestingModule({
            providers: [McpSourceService, { provide: MCP_SOURCE_TREE, useValue: trees }],
        }).compile()
        const service = moduleRef.get(McpSourceService)
        const listing = await service.list("outbox")
        expect(listing.files.map((file) => file.path)).toEqual(["src/app.ts"])
        const file = await service.read("outbox", "src/app.ts")
        expect(file.text).toContain("token = 42")
        const hits = await service.keywordSearch("outbox", "token")
        expect(hits).toHaveLength(1)
    })
})

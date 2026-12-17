import { Test } from "@nestjs/testing"
import { FakeClock, mock } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { MCP_HARNESS_SOURCE, type McpHarnessSource } from "./mcp-harness-source.port"
import type { McpHarnessFile } from "./mcp-harness.policy"
import { McpHarnessService } from "./mcp-harness.service"
import { McpVectorService } from "./mcp-vector.service"

const makeService = async (
    files: ReadonlyArray<McpHarnessFile>,
    vectorSpec: Partial<McpVectorService>,
): Promise<McpHarnessService> => {
    const source = mock<McpHarnessSource>({ files: jest.fn().mockResolvedValue(files) })
    const vectors = mock<McpVectorService>(vectorSpec)
    const clock = new FakeClock("2026-11-17T00:00:00.000Z")
    const moduleRef = await Test.createTestingModule({
        providers: [
            McpHarnessService,
            { provide: MCP_HARNESS_SOURCE, useValue: source },
            { provide: McpVectorService, useValue: vectors },
            { provide: CLOCK, useValue: clock },
        ],
    }).compile()
    return moduleRef.get(McpHarnessService)
}

describe("McpHarnessService over the stored guides and docs", () => {
    const files: ReadonlyArray<McpHarnessFile> = [
        { path: "harness/guides/claude/hooks/vi.md", text: "Hook runs before every tool call in vi" },
        { path: "harness/guides/claude/hooks/en.md", text: "A hook runs before every tool call" },
        { path: "harness/docs/overview/vi.md", text: "Overview of harness" },
        { path: "harness/build/agent-cli/hidden/vi.md", text: "HIDDENBUILDSECRET Hook" },
        { path: "harness/trials/trap/trap.yaml", text: "HIDDENTRAPSECRET" },
    ]

    it("finds guides and docs by keyword in the asked locale and never a build or trial part", async () => {
        const service = await makeService(files, { isConfigured: false })
        const vi = await service.search("vi", "hook", false)
        expect(vi.mode).toBe("keyword")
        expect(vi.hits.map((hit) => hit.path)).toEqual(["guides/claude/hooks"])
        expect((await service.search("en", "hook", false)).hits[0]?.text).toContain("A hook runs")
        expect(JSON.stringify(await service.search("vi", "SECRET", false))).not.toContain("SECRET")
    })

    it("answers empty when the store holds no guide or doc", async () => {
        const service = await makeService([], { isConfigured: false })
        expect(await service.search("vi", "hook", false)).toMatchObject({ hits: [] })
    })

    it("searches semantically when the vector index answers and falls back to keywords when it is off", async () => {
        const semantic = await (
            await makeService(files, {
                isConfigured: true,
                search: jest.fn().mockResolvedValue([{ path: "guides/claude/hooks", line: 1, text: "Hook", score: 0.9 }]),
            })
        ).search("vi", "hook", true)
        expect(semantic.mode).toBe("semantic")
        expect(semantic.fellBack).toBe(false)
        expect(semantic.hits.map((hit) => hit.path)).toEqual(["guides/claude/hooks"])

        expect(await (await makeService(files, { isConfigured: false })).search("vi", "hook", true)).toMatchObject({
            mode: "keyword",
            fellBack: true,
        })
    })

    it("reindexes every locale through the vector service", async () => {
        const sync = jest.fn().mockResolvedValue({ scope: "harness:harness:vi", chunks: 1, embedded: 1, reused: 0, pruned: 0 })
        const service = await makeService(files, { isConfigured: true, sync })
        const report = await service.reindex()
        expect(report.documents).toBe(3)
        expect(report.scopes).toHaveLength(2)
        expect(sync).toHaveBeenCalledTimes(2)
    })
})

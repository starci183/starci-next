import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { MCP_EMBEDDER, type McpEmbedder } from "./mcp-embedder.port"
import { MCP_VECTOR_STORE, type McpVectorStore } from "./mcp-vector-store.port"
import { McpVectorService } from "./mcp-vector.service"

describe("McpVectorService", () => {
    it("embeds missing chunks and ranks nearest hits", async () => {
        const embedder = mock<McpEmbedder>({
            isConfigured: true,
            model: "m/1024",
            embed: jest.fn().mockResolvedValue([[1, 0]]),
        })
        const store = mock<McpVectorStore>({
            isConfigured: true,
            known: jest.fn().mockResolvedValue(new Map()),
            held: jest.fn().mockResolvedValue({ held: new Map(), lost: 0 }),
            put: jest.fn().mockResolvedValue(undefined),
            retag: jest.fn().mockResolvedValue(undefined),
            nearest: jest.fn().mockResolvedValue([]),
            prune: jest.fn().mockResolvedValue(0),
        })
        const logger = mock<Logger>()
        const moduleRef = await Test.createTestingModule({
            providers: [
                McpVectorService,
                { provide: MCP_EMBEDDER, useValue: embedder },
                { provide: MCP_VECTOR_STORE, useValue: store },
                { provide: LOGGER, useValue: logger },
            ],
        }).compile()
        const service = moduleRef.get(McpVectorService)
        const corpus = {
            scope: { kind: "lesson" as const, sourceId: "outbox", locale: "en" },
            access: "free" as const,
            readable: ["free" as const],
        }
        const report = await service.sync(corpus, [{ path: "section/1", line: 1, text: "Outbox invariant" }], true)
        expect(report).toMatchObject({ scope: "lesson:outbox:en", chunks: 1, embedded: 1, restored: 0, reused: 0, pruned: 0 })
        expect(store.held).toHaveBeenCalledTimes(1)
        expect(store.known).not.toHaveBeenCalled()

        jest.mocked(store.held).mockResolvedValueOnce({ held: new Map(), lost: 1 })
        const rebuilt = await service.sync(corpus, [{ path: "section/1", line: 1, text: "Outbox invariant" }], true)
        expect(rebuilt).toMatchObject({ chunks: 1, embedded: 1, restored: 1, reused: 0 })

        await service.search(corpus, [{ path: "section/1", line: 1, text: "Outbox invariant" }], "outbox")
        expect(store.known).toHaveBeenCalledTimes(1)
        expect(store.held).toHaveBeenCalledTimes(2)
    })

    it("returns null when unconfigured", async () => {
        const embedder = mock<McpEmbedder>({ isConfigured: false, model: "off" })
        const store = mock<McpVectorStore>({ isConfigured: false })
        const logger = mock<Logger>()
        const moduleRef = await Test.createTestingModule({
            providers: [
                McpVectorService,
                { provide: MCP_EMBEDDER, useValue: embedder },
                { provide: MCP_VECTOR_STORE, useValue: store },
                { provide: LOGGER, useValue: logger },
            ],
        }).compile()
        const service = moduleRef.get(McpVectorService)
        const corpus = {
            scope: { kind: "lesson" as const, sourceId: "outbox", locale: "en" },
            access: "free" as const,
            readable: ["free" as const],
        }
        expect(await service.search(corpus, [{ path: "section/1", line: 1, text: "Outbox" }], "outbox")).toBeNull()
    })
})

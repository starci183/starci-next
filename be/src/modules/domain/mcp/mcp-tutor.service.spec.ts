import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { AttemptOpenerService } from "@modules/domain/attempt"
import { LessonReadService } from "@modules/domain/lesson"
import { MCP_OPTIONS } from "./mcp.decorators"
import { McpHarnessService } from "./mcp-harness.service"
import { MCP_RELAY_DEVICES, MCP_RELAY_FEED, type McpRelayDevices, type McpRelayFeed } from "./mcp-relay.port"
import { McpSourceService } from "./mcp-source.service"
import { McpTutorService } from "./mcp-tutor.service"
import { McpVectorService } from "./mcp-vector.service"

describe("McpTutorService", () => {
    it("returns connectInfo and delegates outline to LessonReadService", async () => {
        const lessons = mock<LessonReadService>({
            find: jest.fn().mockResolvedValue({
                id: "outbox",
                title: "Outbox",
                description: "Desc",
                learningOutcomes: [{ id: "o1", text: "Outcome" }],
                sections: [{ id: "1-essential", phase: "explain", title: "Core", locked: false, body: "Body" }],
                isPremium: false,
            }),
        })
        const source = mock<McpSourceService>()
        const vectors = mock<McpVectorService>({ isConfigured: false })
        const harness = mock<McpHarnessService>()
        const openers = mock<AttemptOpenerService>()
        const devices = mock<McpRelayDevices>({ devices: jest.fn().mockResolvedValue([]) })
        const feed = mock<McpRelayFeed>({ runEvents: jest.fn().mockResolvedValue([]) })
        const options = { tokenLimit: 5, publicUrl: "https://mcp.starci.org", embed: null, qdrant: null }

        const moduleRef = await Test.createTestingModule({
            providers: [
                McpTutorService,
                { provide: LessonReadService, useValue: lessons },
                { provide: McpSourceService, useValue: source },
                { provide: McpVectorService, useValue: vectors },
                { provide: McpHarnessService, useValue: harness },
                { provide: AttemptOpenerService, useValue: openers },
                { provide: MCP_OPTIONS, useValue: options },
                { provide: MCP_RELAY_DEVICES, useValue: devices },
                { provide: MCP_RELAY_FEED, useValue: feed },
            ],
        }).compile()
        const service = moduleRef.get(McpTutorService)
        expect(service.connectInfo()).toEqual({ endpoint: "https://mcp.starci.org", tokenLimit: 5 })
        const outline = await service.outline("learner-1", "outbox", "en")
        expect(outline.id).toBe("outbox")
        expect(outline.sections).toHaveLength(1)
    })
})

import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { isMcpLessonId, lessonMcpNameOf, McpServerFactory } from "./mcp-server.service"
import { McpTutorService } from "./mcp-tutor.service"

describe("McpServerFactory", () => {
    it("creates a server for a learner and formats lesson server names", async () => {
        const tutor = mock<McpTutorService>()
        const moduleRef = await Test.createTestingModule({
            providers: [McpServerFactory, { provide: McpTutorService, useValue: tutor }],
        }).compile()
        const factory = moduleRef.get(McpServerFactory)
        const server = factory.create("learner-1", "outbox")
        expect(server).toBeDefined()
        expect(lessonMcpNameOf("outbox")).toBe("starci-outbox")
        expect(isMcpLessonId("outbox")).toBe(true)
        expect(isMcpLessonId("../bad")).toBe(false)
    })
})

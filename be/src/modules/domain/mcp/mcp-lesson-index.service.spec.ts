import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { LessonReadService } from "@modules/domain/lesson"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import { McpLessonIndexService } from "./mcp-lesson-index.service"
import { McpSourceService } from "./mcp-source.service"
import { McpVectorService } from "./mcp-vector.service"

describe("McpLessonIndexService", () => {
    it("reindexes live lessons and records lessons without source", async () => {
        const lessons = mock<LessonReadService>({
            catalog: jest.fn().mockResolvedValue([{ id: "outbox" }]),
            read: jest.fn().mockResolvedValue({
                id: "outbox",
                locale: "vi",
                title: "Outbox",
                description: "Desc",
                overview: "Overview",
                learningOutcomes: [],
                sections: [],
                isPremium: false,
                essential: null,
            }),
        })
        const source = mock<McpSourceService>({
            chunks: jest.fn().mockRejectedValue(new McpError({ code: McpErrorCode.SourceUnavailable })),
        })
        const vectors = mock<McpVectorService>({
            sync: jest.fn().mockResolvedValue({ scope: "lesson:outbox:vi", chunks: 1, embedded: 1, reused: 0, pruned: 0 }),
        })
        const moduleRef = await Test.createTestingModule({
            providers: [
                McpLessonIndexService,
                { provide: LessonReadService, useValue: lessons },
                { provide: McpSourceService, useValue: source },
                { provide: McpVectorService, useValue: vectors },
            ],
        }).compile()
        const service = moduleRef.get(McpLessonIndexService)
        const report = await service.reindex()
        expect(report.lessons).toBe(1)
        expect(report.withoutSource).toEqual(["outbox"])
        expect(report.scopes).toHaveLength(2)
    })
})

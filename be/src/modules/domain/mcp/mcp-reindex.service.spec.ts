import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { McpHarnessService } from "./mcp-harness.service"
import { McpLessonIndexService } from "./mcp-lesson-index.service"
import { McpReindexService } from "./mcp-reindex.service"
import { McpLogEvent } from "./mcp.log-events"

describe("McpReindexService", () => {
    it("runs the harness and the lesson batch jobs once and logs each scope", async () => {
        const harness = mock<McpHarnessService>()
        harness.reindex.mockResolvedValue({
            documents: 4,
            scopes: [{ scope: "harness:vi", chunks: 3, embedded: 1, reused: 2, pruned: 0 }],
        })
        const lessons = mock<McpLessonIndexService>()
        lessons.reindex.mockResolvedValue({
            lessons: 1,
            scopes: [{ scope: "lesson:a:vi", chunks: 9, embedded: 9, reused: 0, pruned: 0 }],
            withoutSource: ["b"],
        })
        const logger = mock<Logger>()
        const moduleRef = await Test.createTestingModule({
            providers: [
                McpReindexService,
                { provide: McpHarnessService, useValue: harness },
                { provide: McpLessonIndexService, useValue: lessons },
                { provide: LOGGER, useValue: logger },
            ],
        }).compile()

        await expect(moduleRef.get(McpReindexService).reindexAll()).resolves.toBeUndefined()

        expect(harness.reindex).toHaveBeenCalledTimes(1)
        expect(lessons.reindex).toHaveBeenCalledTimes(1)
        expect(logger.info).toHaveBeenCalledWith(
            McpLogEvent.Reindexed,
            expect.objectContaining({ scope: "harness:vi" }),
        )
        expect(logger.info).toHaveBeenCalledWith(
            McpLogEvent.Reindexed,
            expect.objectContaining({ scope: "lesson:a:vi" }),
        )
        expect(logger.info).toHaveBeenCalledWith(McpLogEvent.ReindexNoSource, { lessons: "b" })
        expect(logger.warn).not.toHaveBeenCalled()
    })
})

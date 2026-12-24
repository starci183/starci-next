import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { McpHarnessService } from "./mcp-harness.service"
import { McpLessonIndexService } from "./mcp-lesson-index.service"
import { McpReindexService } from "./mcp-reindex.service"
import { McpLogEvent } from "./mcp.log-events"

/** The service over the two batch jobs the spec doubles, with the logger it writes to. */
const build = async () => {
    const harness = mock<McpHarnessService>()
    const lessons = mock<McpLessonIndexService>()
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            McpReindexService,
            { provide: McpHarnessService, useValue: harness },
            { provide: McpLessonIndexService, useValue: lessons },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(McpReindexService), harness, lessons, logger }
}

describe("McpReindexService", () => {
    it("runs the harness and the lesson batch jobs once and logs each scope", async () => {
        const { service, harness, lessons, logger } = await build()
        harness.reindex.mockResolvedValue({
            documents: 4,
            scopes: [{ scope: "harness:vi", chunks: 3, embedded: 1, restored: 0, reused: 2, pruned: 0 }],
        })
        lessons.reindex.mockResolvedValue({
            lessons: 1,
            scopes: [{ scope: "lesson:a:vi", chunks: 9, embedded: 9, restored: 0, reused: 0, pruned: 0 }],
            withoutSource: ["b"],
        })

        await expect(service.reindexAll()).resolves.toBeUndefined()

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

    it("says how many chunks it embedded again because Qdrant had lost their vectors", async () => {
        const { service, harness, lessons, logger } = await build()
        harness.reindex.mockResolvedValue({
            documents: 2,
            scopes: [
                { scope: "harness:harness:en", chunks: 3, embedded: 3, restored: 3, reused: 0, pruned: 0 },
                { scope: "harness:harness:vi", chunks: 2, embedded: 2, restored: 2, reused: 0, pruned: 0 },
            ],
        })
        lessons.reindex.mockResolvedValue({ lessons: 0, scopes: [], withoutSource: [] })

        await service.reindexAll()

        expect(logger.warn).toHaveBeenCalledWith(McpLogEvent.ReindexRestored, { restored: 5, scopes: 2 })
    })
})

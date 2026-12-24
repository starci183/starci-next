import { Injectable } from "@nestjs/common"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { McpHarnessService } from "./mcp-harness.service"
import { McpLessonIndexService } from "./mcp-lesson-index.service"
import { McpLogEvent } from "./mcp.log-events"

@Injectable()
/**
 * Orchestrates the semantic index batch job: embeds changed harness guides/docs and live lessons (both locales and source),
 * prunes removed chunks, and logs one info event per corpus.
 */
export class McpReindexService {
    constructor(
        private readonly harness: McpHarnessService,
        private readonly lessons: McpLessonIndexService,
        @InjectLogger() private readonly logger: Logger,
    ) {}

    /**
     * Runs both harness and lesson reindexing and records what each corpus embedded, reused, and pruned, and in one warning how
     * many chunks were embedded again because Qdrant had lost their vectors.
     */
    async reindexAll(): Promise<void> {
        const report = await this.harness.reindex()
        const lessons = await this.lessons.reindex()
        const scopes = [...report.scopes, ...lessons.scopes]
        for (const scope of scopes) this.logger.info(McpLogEvent.Reindexed, { ...scope })
        const restored = scopes.reduce((sum, scope) => sum + scope.restored, 0)
        // Qdrant had lost vectors the rows still named; they are kept nowhere else, so they were embedded again.
        if (restored > 0) this.logger.warn(McpLogEvent.ReindexRestored, { restored, scopes: scopes.filter((scope) => scope.restored > 0).length })
        if (report.scopes.length + lessons.scopes.length === 0)
            this.logger.warn(McpLogEvent.ReindexSkipped, { documents: report.documents, lessons: lessons.lessons })
        if (lessons.withoutSource.length > 0)
            this.logger.info(McpLogEvent.ReindexNoSource, { lessons: lessons.withoutSource.join(",") })
    }
}

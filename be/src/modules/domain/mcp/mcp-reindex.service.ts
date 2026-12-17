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

    /** Runs both harness and lesson reindexing and records what each corpus embedded, reused, and pruned. */
    async reindexAll(): Promise<void> {
        const report = await this.harness.reindex()
        const lessons = await this.lessons.reindex()
        for (const scope of [...report.scopes, ...lessons.scopes]) this.logger.info(McpLogEvent.Reindexed, { ...scope })
        if (report.scopes.length + lessons.scopes.length === 0)
            this.logger.warn(McpLogEvent.ReindexSkipped, { documents: report.documents, lessons: lessons.lessons })
        if (lessons.withoutSource.length > 0)
            this.logger.info(McpLogEvent.ReindexNoSource, { lessons: lessons.withoutSource.join(",") })
    }
}

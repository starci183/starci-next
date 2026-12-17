import { CommandRunner, SubCommand } from "nest-commander"
import { McpReindexService } from "@modules/domain/mcp"

@SubCommand({
    name: "reindex",
    description:
        "Embed the harness guides and docs, every live lesson (both locales) and its source that changed since the last run (by content hash) and drop what is gone",
})
/**
 * `cli mcp reindex`: the batch job of the semantic index. Delegates to `McpReindexService` to embed changed chunks,
 * prune removed ones, and record one info event per corpus.
 */
export class ReindexMcpCli extends CommandRunner {
    constructor(private readonly reindex: McpReindexService) {
        super()
    }

    /** Runs the job and records what each corpus embedded, reused and pruned. */
    run(): Promise<void> {
        return this.reindex.reindexAll()
    }
}

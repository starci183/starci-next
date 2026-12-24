/** Structured log events emitted by the mcp capability. */
export enum McpLogEvent {
    /** Semantic reindex completed for a corpus scope. */
    Reindexed = "mcp.reindex.completed",
    /** Semantic reindex embedded chunks again whose vectors Qdrant had lost (a lost collection or volume). */
    ReindexRestored = "mcp.reindex.restored",
    /** Semantic reindex skipped when the embedder or vector store is unconfigured. */
    ReindexSkipped = "mcp.reindex.skipped",
    /** Lesson had no source tree during reindex. */
    ReindexNoSource = "mcp.reindex.no_source",
    /** Semantic search fell back to keyword search after an embedder or vector store error. */
    SemanticSearchFallback = "mcp.semantic.search_fallback",
    /** Semantic corpus sync was skipped after an embedder or vector store error. */
    SemanticSyncSkipped = "mcp.semantic.sync_skipped",
    /** Embedding request failed and returned null so callers fall back to keyword search. */
    EmbedFailed = "mcp.embed.failed",
}

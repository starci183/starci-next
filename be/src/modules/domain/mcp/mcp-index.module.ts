import { Module } from "@nestjs/common"
import { LessonSourceService } from "@modules/domain/lesson"
import { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } from "./mcp-index.module-definition"
import { MCP_INDEX_OPTIONS } from "./mcp-index.decorators"
import { MCP_EMBEDDER } from "./mcp-embedder.port"
import { McpHarnessStoreAdapter } from "./mcp-harness-store.adapter"
import { MCP_HARNESS_SOURCE } from "./mcp-harness-source.port"
import { McpHarnessService } from "./mcp-harness.service"
import { McpLessonIndexService } from "./mcp-lesson-index.service"
import { McpReindexService } from "./mcp-reindex.service"
import { MCP_SOURCE_TREE } from "./mcp-source-tree.port"
import { McpSourceService } from "./mcp-source.service"
import { McpRouterAdapter } from "./mcp-router.adapter"
import { McpUnconfiguredAdapter } from "./mcp-unconfigured.adapter"
import { McpVectorService } from "./mcp-vector.service"
import { MCP_VECTOR_STORE } from "./mcp-vector-store.port"

@Module({
    providers: [
        { provide: MCP_INDEX_OPTIONS, useExisting: MODULE_OPTIONS_TOKEN },
        McpVectorService,
        McpHarnessService,
        McpSourceService,
        McpLessonIndexService,
        McpReindexService,
        { provide: MCP_SOURCE_TREE, useExisting: LessonSourceService },
        { provide: MCP_EMBEDDER, useClass: McpRouterAdapter },
        { provide: MCP_VECTOR_STORE, useClass: McpUnconfiguredAdapter },
        { provide: MCP_HARNESS_SOURCE, useClass: McpHarnessStoreAdapter },
    ],
    exports: [McpVectorService, McpHarnessService, McpSourceService, McpLessonIndexService, McpReindexService],
})
/**
 * The semantic index of the mcp capability: the embedder port (the ai-router local provider), the vector store port (Postgres
 * point rows and Qdrant points, or the unconfigured store when no Qdrant is declared), the index that embeds only new content
 * hashes, the harness guides and docs, the lesson source reader and the batch jobs of the harness and of the lessons. It needs the
 * clock, the http client, the primary database and the lesson capability (the lesson read and the source tree), so the command
 * line composes it without the relay.
 */
export class McpIndexModule extends ConfigurableModuleClass {}

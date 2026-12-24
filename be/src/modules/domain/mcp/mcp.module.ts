import { Module, type DynamicModule } from "@nestjs/common"
import { LessonSourceService } from "@modules/domain/lesson"
import { QdrantModule } from "@modules/integrations/qdrant"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./mcp.module-definition"
import { MCP_DISABLED_ACCOUNTS } from "./mcp-disabled-accounts.port"
import { MCP_EMBEDDER } from "./mcp-embedder.port"
import { McpHarnessStoreAdapter } from "./mcp-harness-store.adapter"
import { MCP_HARNESS_SOURCE } from "./mcp-harness-source.port"
import { McpHarnessService } from "./mcp-harness.service"
import { McpHttpService } from "./mcp-http.service"
import { MCP_INDEX_OPTIONS } from "./mcp-index.decorators"
import { McpLabService } from "./mcp-lab.service"
import { McpLessonIndexService } from "./mcp-lesson-index.service"
import { MCP_PAYLOAD_INDEXES, McpQdrantService } from "./mcp-qdrant.service"
import { McpRouterAdapter } from "./mcp-router.adapter"
import { McpServerService } from "./mcp-server.service"
import { MCP_SOURCE_TREE } from "./mcp-source-tree.port"
import { McpSourceService } from "./mcp-source.service"
import { McpTokenService } from "./mcp-token.service"
import { McpTutorService } from "./mcp-tutor.service"
import { McpUnconfiguredAdapter } from "./mcp-unconfigured.adapter"
import { McpVectorService } from "./mcp-vector.service"
import { MCP_VECTOR_STORE } from "./mcp-vector-store.port"
import { McpReindexService } from "./mcp-reindex.service"

@Module({})
/**
 * The mcp capability: the learner's personal access tokens, the lesson companion the learner's AI reads and acts through
 * (lesson text through the app's own gating, the pinned source, scenarios, the learner's own runs and one confirmed run
 * request), the semantic search over what the learner may read and the free harness search. The app that composes it also
 * composes the lesson, entitlement and relay capabilities.
 */
export class McpModule extends ConfigurableModuleClass {
    /** Registers the services and the semantic index (pgvector store, local embedder, harness content) with its batch reindex. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const qdrant = options.qdrant
        return {
            ...base,
            imports: [
                ...(base.imports ?? []),
                ...(qdrant === null
                    ? []
                    : [QdrantModule.register({ isGlobal: false, ...qdrant, payloadIndexes: MCP_PAYLOAD_INDEXES })]),
            ],
            providers: [
                ...(base.providers ?? []),
                { provide: MCP_INDEX_OPTIONS, useValue: { embed: options.embed, qdrant: options.qdrant } },
                McpVectorService,
                McpHarnessService,
                McpSourceService,
                McpLessonIndexService,
                McpReindexService,
                { provide: MCP_SOURCE_TREE, useExisting: LessonSourceService },
                { provide: MCP_EMBEDDER, useClass: McpRouterAdapter },
                {
                    provide: MCP_VECTOR_STORE,
                    useClass: qdrant === null ? McpUnconfiguredAdapter : McpQdrantService,
                },
                { provide: MCP_HARNESS_SOURCE, useClass: McpHarnessStoreAdapter },
                { provide: MCP_DISABLED_ACCOUNTS, useExisting: options.disabledAccounts },
                McpTokenService,
                McpLabService,
                McpTutorService,
                McpServerService,
                McpHttpService,
            ],
            exports: [McpTokenService, McpTutorService, McpServerService, McpHttpService, McpReindexService],
        }
    }
}

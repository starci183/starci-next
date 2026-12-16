import { defineConfigurableModule } from "@starci/nest-kit"
import type { McpIndexOptions } from "./mcp-index.options"

/** The configurable-module base of the semantic index. */
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } = defineConfigurableModule<McpIndexOptions>()

/**
 * The relay client (integration): the learner's machine talking to the relay doors of the core api.
 */
export { InjectRelayClient } from "./relay-client.decorators"
export {
    McpServer,
    ResourceTemplate,
    StreamableHTTPServerTransport,
    type CallToolResult,
} from "./mcp-sdk.adapter"
export { parseRelayClientConfig } from "./relay-client.config"
export { RelayClientModule } from "./relay-client.module"
export { RelayRefusalCode } from "./relay-client.contracts"
export type { RelayClientPort } from "./relay-client.port"

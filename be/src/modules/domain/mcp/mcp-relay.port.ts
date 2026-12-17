import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Injection token for the relay device lookup port consumed by MCP tutor tools. */
export const MCP_RELAY_DEVICES: unique symbol = Symbol("domain.mcp.relay.devices")

/** Injection token for the relay run feed port consumed by MCP tutor tools. */
export const MCP_RELAY_FEED: unique symbol = Symbol("domain.mcp.relay.feed")

/** Injects the optional relay device lookup port. */
export const InjectMcpRelayDevices = (): TypedParameterDecorator<McpRelayDevices> =>
    injector<McpRelayDevices>(MCP_RELAY_DEVICES)

/** Injects the optional relay run feed port. */
export const InjectMcpRelayFeed = (): TypedParameterDecorator<McpRelayFeed> => injector<McpRelayFeed>(MCP_RELAY_FEED)

/** Minimal view of a learner's paired relay device. */
export interface McpRelayDevice {
    readonly id: string
    readonly name: string
    readonly online: boolean
}

/** Minimal view of a learner's scenario run event from the relay feed. */
export interface McpRelayRunEvent {
    readonly runId: string
    readonly kind: string
    readonly checkId: string
    readonly passed: boolean | null
    readonly exitCode: number | null
    readonly commit: string | null
    readonly text: string | null
    readonly at: string
}

/** Target device for a scenario run manifest request. */
export interface McpRelayDeviceTarget {
    readonly learnerId: string
    readonly deviceId: string
}

/** Scenario run manifest request input. */
export interface McpRelayScenarioRequest {
    readonly lessonId: string
    readonly scenarioId: string
    readonly guardsOff: ReadonlyArray<string>
}

/** One check entry in a signed scenario manifest. */
export interface McpRelayManifestCheck {
    readonly command: string
}

/** Signed scenario manifest body returned by the relay feed. */
export interface McpRelayManifestBody {
    readonly manifestId: string
    readonly checks: ReadonlyArray<McpRelayManifestCheck>
}

/** Signed scenario manifest envelope returned by the relay feed. */
export interface McpRelaySignedManifest {
    readonly body: McpRelayManifestBody
}

/** Port for listing a learner's paired relay devices. */
export interface McpRelayDevices {
    devices(learnerId: string): Promise<ReadonlyArray<McpRelayDevice>>
}

/** Port for reading learner run events and requesting scenario manifests. */
export interface McpRelayFeed {
    runEvents(learnerId: string, task: string): Promise<ReadonlyArray<McpRelayRunEvent>>
    scenarioManifest(target: McpRelayDeviceTarget, request: McpRelayScenarioRequest): Promise<McpRelaySignedManifest>
}

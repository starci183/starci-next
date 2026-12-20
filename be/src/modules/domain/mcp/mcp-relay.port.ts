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
    /** Relay-assigned identifier of the paired device; a run request names the device by it. */
    readonly id: string
    /** Label the learner gave the device when pairing it, used to tell several devices apart. */
    readonly name: string
    /** True when the device is listening for run requests now; false means no run can be delivered to it. */
    readonly online: boolean
}

/** Minimal view of a learner's scenario run event from the relay feed. */
export interface McpRelayRunEvent {
    /** Id of the scenario run the event belongs to; every event of one run shares it. */
    readonly runId: string
    /** Event type as the relay labels it, used to tell the events of a run apart. */
    readonly kind: string
    /** Id of the check the event reports on, matching a check of the run. */
    readonly checkId: string
    /** Verdict of the check: true when it passed, false when it failed, null when the event carries no verdict. */
    readonly passed: boolean | null
    /** Exit code of the command the check ran, or null when no command finished. */
    readonly exitCode: number | null
    /** Commit the run was made against, or null when the event does not name one. */
    readonly commit: string | null
    /** Log or message text of the event, or null when it has none. */
    readonly text: string | null
    /** Moment the event was recorded, as the relay reports it. */
    readonly at: string
}

/** Target device for a scenario run manifest request. */
export interface McpRelayDeviceTarget {
    /** Learner who owns the device; the relay only addresses a device this learner paired. */
    readonly learnerId: string
    /** Device of that learner the run request is addressed to, as listed by the device lookup. */
    readonly deviceId: string
}

/** Scenario run manifest request input. */
export interface McpRelayScenarioRequest {
    /** Lesson whose scenario the manifest is asked for. */
    readonly lessonId: string
    /** Scenario of that lesson to run. */
    readonly scenarioId: string
    /** Names of the guards the learner switches off for this run; an empty list keeps every guard on. */
    readonly guardsOff: ReadonlyArray<string>
}

/** One check entry in a signed scenario manifest. */
export interface McpRelayManifestCheck {
    /** Exact shell command of the check; the learner sees it before anything runs. */
    readonly command: string
}

/** Signed scenario manifest body returned by the relay feed. */
export interface McpRelayManifestBody {
    /** Id the relay gives this manifest, so a run can be matched to the manifest it followed. */
    readonly manifestId: string
    /** Checks the scenario allows; only these commands may run. */
    readonly checks: ReadonlyArray<McpRelayManifestCheck>
}

/** Signed scenario manifest envelope returned by the relay feed. */
export interface McpRelaySignedManifest {
    /** The manifest content the relay signed; the signature covers this body. */
    readonly body: McpRelayManifestBody
}

/** Port for listing a learner's paired relay devices. */
export interface McpRelayDevices {
    /** Lists the devices the learner has paired; an empty list means none are paired. */
    devices(learnerId: string): Promise<ReadonlyArray<McpRelayDevice>>
}

/** Port for reading learner run events and requesting scenario manifests. */
export interface McpRelayFeed {
    /** Reads the run events the learner's devices relayed for one task. */
    runEvents(learnerId: string, task: string): Promise<ReadonlyArray<McpRelayRunEvent>>
    /** Asks the relay for a signed manifest of one scenario run on one device; the device runs only what it lists. */
    scenarioManifest(target: McpRelayDeviceTarget, request: McpRelayScenarioRequest): Promise<McpRelaySignedManifest>
}

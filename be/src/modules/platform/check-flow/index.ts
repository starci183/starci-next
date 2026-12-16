/**
 * The check-flow language (platform): one declarative language for the server probes and the CLI's e2e flows, and one interpreter
 * both run. A flow is data (steps of HTTP requests with templates, fan-out, waits and a sink, captures, and assertions on status,
 * headers, JSON paths, counts and timing); adding a probe or an e2e flow is a YAML file in the content repository, never code.
 * Only the primitives live here: `parseCheckFlow` checks a document whole, `CheckFlowRunner` runs it through the ports the host
 * binds (the server's guarded probe client and public sink, or the CLI's local transport and sink).
 */
export type { CheckFlow, FlowPlugin, FlowPluginContext, FlowResponse, FlowVerdict } from "./check-flow.contracts"
export type { FlowPorts, FlowSink, OpenedSink, SinkEvent } from "./check-flow.port"
export { parseCheckFlow } from "./check-flow-parse.policy"
export { flowOfMarkdown } from "./check-flow-document.policy"
export { CheckFlowRunner } from "./check-flow-runner.adapter"
export { FetchFlowTransport, systemFlowClock } from "./check-flow-fetch.client"
export { LocalFlowSink, SINK_EVENT_BYTES_MAX, SINK_EVENTS_MAX } from "./check-flow-local-sink.adapter"

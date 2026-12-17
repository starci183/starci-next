/**
 * The local check-flow primitives (platform): the plugins a learner's machine adds to the shared check-flow language
 * (`@modules/platform/check-flow`) so a doctor probe can check files, JSON and TOML values, the environment, a command, Claude
 * Code hooks and a git commit. Names and semantics follow the content repository's `schemas/harness-probe.schema.json` and its
 * reference evaluator `scripts/validate-harness.mjs`. The server never registers them, so its schema refuses a doctor file.
 * `probeFlowOf` turns a probe document into the one-step flow the interpreter runs.
 */
export type { ProcessPort } from "./check-flow-local.port"
export { NodeProcessPort } from "./check-flow-local-process.adapter"
export { localPlugins, probeFlowOf } from "./check-flow-local-plugins.adapter"
export type { LocalPlugins } from "./check-flow-local-plugins.adapter"

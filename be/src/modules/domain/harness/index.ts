/**
 * The harness capability: the standalone /harness area with three parts (Build, Use, Docs), free for everyone.
 *
 * - `HarnessReadService`: the hub, builds with stage state, guides, docs, doctor, trial and the packs the relay serves.
 * - `HarnessProofService` binds a build to the learner GitHub repository (no Project, no Premium); `HarnessCiService` takes the
 *   attested CI runs of that repository as proof, and a proved build reaches the career producer as `harness.build-proved`.
 *
 * Relayed results are practice and live in the relay; this capability never asks the entitlement question.
 */
export { HARNESS_ERROR_KINDS } from "./errors/harness.error"
export { HARNESS_MESSAGES } from "./messages/harness.messages"
export { harnessEntities } from "./persistence/entities"
export { HARNESS_LOCALES, HARNESS_TOOLS } from "./harness.contracts"
export type {
    HarnessBuildSummaryView,
    HarnessBuildView,
    HarnessDocSummaryView,
    HarnessDocView,
    HarnessDoctorView,
    HarnessGuideSummaryView,
    HarnessGuideView,
    HarnessHubView,
    HarnessLocale,
    HarnessProbeResultView,
    HarnessProbeStatus,
    HarnessProofState,
    HarnessRawFile,
    HarnessStageView,
    HarnessTool,
    HarnessTrapView,
} from "./harness.contracts"
export type { HarnessPack } from "./harness-read.service"
export { HarnessModule } from "./harness.module"
export { HarnessProofService } from "./harness-proof.service"
export type { HarnessBindingView } from "./harness-proof.service"
export { HarnessCiService } from "./harness-ci.service"
export { HarnessReadService } from "./harness-read.service"
export { HarnessViewerService } from "./harness-viewer.service"
export {
    toHarnessBuildSummaryWires,
    toHarnessBuildWire,
    toHarnessDoctorWire,
    toHarnessDocSummaryWires,
    toHarnessDocWire,
    toHarnessGuideSummaryWires,
    toHarnessGuideWire,
    toHarnessHubWire,
    toHarnessTrapWires,
} from "./harness-wire.mapper"
export {
    HarnessBuildsSeedSet,
    HarnessDocsSeedSet,
    HarnessDoctorPacksSeedSet,
    HarnessGuidesSeedSet,
    HarnessProbesSeedSet,
    HarnessTrapsSeedSet,
} from "./harness-seed.service"

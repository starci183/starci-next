/**
 * The harness capability: the standalone /harness area with three parts (Build, Use, Docs), free for everyone.
 *
 * - `HarnessReadService`: the hub, builds with stage state, guides, docs, doctor, trial and the packs the relay serves.
 * - `HarnessProofService` binds a build to the learner GitHub repository (no Project, no Premium); `HarnessCiService` takes the
 *   attested CI runs of that repository as proof, and a proved build is told to career as `learning.harness-build-proved`
 *   (`HarnessProvedAnnouncementService`), which makes the CV item `harness.build-proved` of it.
 *
 * Relayed results are practice: they are read through the `HARNESS_RELAY_RESULTS` port, which the app binds with
 * `HarnessModule.register({ relay: RelayResultsProjection })`; this capability never asks the entitlement question.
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
    HarnessRunRow,
    HarnessStageView,
    HarnessTool,
    HarnessTrapView,
} from "./harness.contracts"
export { HarnessModule } from "./harness.module"
export { HarnessProofService } from "./harness-proof.service"
export type { HarnessBindingView } from "./harness-proof.service"
export { HarnessCiService } from "./harness-ci.service"
export { HarnessProvedAnnouncementService } from "./harness-proved-announcement.service"
export { HarnessReadService } from "./harness-read.service"
export { HARNESS_RELAY_RESULTS, InjectHarnessRelayResults } from "./harness-relay.port"
export type { HarnessRelayResults } from "./harness-relay.port"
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

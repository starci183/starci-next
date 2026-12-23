/**
 * The project capability (the Projects shard, decision.projects.model).
 */
export { PROJECT_ERROR_KINDS } from "./errors/project.error"
export { PROJECT_MESSAGES } from "./messages/project.messages"
export { AiProjectCoachClient } from "./ai-project-coach.client"
export { milestoneIn } from "./project-check-set-lookup.policy"
export { ProjectCheckSetStoreAdapter } from "./project-check-set-store.adapter"
export {
    ProjectCatalogSeedSet,
    ProjectKitSeedSet,
    ProjectProbesSeedSet,
} from "./project-check-document.service"
export { parseProjectConfig } from "./project.config"
export { ProjectCiService } from "./project-ci.service"
export { ProjectCiProofService } from "./project-ci-proof.service"
export { ProjectCodeReadService } from "./project-code-read.service"
export { ProjectModule } from "./project.module"
export { BusStreakClient } from "./bus-streak.client"
export { ProjectStreakOutboxService } from "./project-streak-outbox.service"
export { GithubOidcClient } from "./github-oidc.client"
export { ProjectPracticeService } from "./project-practice.service"
export { ProjectProbeService } from "./project-probe.service"
export { ProjectProbeSinkService } from "./project-probe-sink.service"
export { ProjectCheckSetService } from "./project-check-set.service"
export { checkSetOf } from "./project-check-set.policy"
export type { CheckSet } from "./project-check-set.contracts"
export { ProjectExtrasService } from "./project-extras.service"
export { ProjectReadService } from "./project-read.service"
export { ProjectRepositoryService } from "./project-repository.service"
export { ProjectStarterKitService } from "./project-starter-kit.service"
export type { ProjectKitView } from "./project-starter-kit.contracts"
export { ProjectService } from "./project.service"
export { projectEntities } from "./persistence/entities"
export type { ProjectRelayPort } from "./project-relay.port"
export type { CiAttestationVerifier } from "./project-ci-attestation.port"
export type { CiAttestation, CiAttestationRequest, ProjectRepositoryView } from "./project-params.contracts"
export type {
    ConceptView,
    MilestoneView,
    ProbeRunView,
    ProjectCatalogView,
    ProjectDeletedView,
    ProjectSecretView,
    ProjectSummaryView,
    ProjectView,
    CodeReadView,
    CvPreviewView,
    ProvedConceptView,
} from "./project-view.contracts"
export type { RelayResultsRequest } from "./project-params.contracts"
export type { ProjectKind, ProjectLocale, RelayCheckResult } from "./project.contracts"

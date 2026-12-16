import type {
    ProjectCiRunEntity,
    ProjectConceptEntity,
    ProjectEntity,
    ProjectEvidenceEntity,
    ProjectProbeRunEntity,
} from "./persistence/entities"
import type { CiRunRow, ConceptRow, EvidenceDbRow, ProbeRunRow, ProjectRow } from "./persistence/project.rows"

/** Maps a TypeORM `ProjectEntity` to the `ProjectRow` view mapper shape. */
export const projectRowOf = (entity: ProjectEntity): ProjectRow => ({
    project_id: entity.projectId,
    learner_id: entity.learnerId,
    name: entity.name,
    kind: entity.kind,
    topic: entity.topic,
    language: entity.language,
    stack: entity.stack,
    track: entity.track,
    repo_url: entity.repoUrl,
    deployed_url: entity.deployedUrl,
    ci_secret: entity.ciSecret,
    created_at: entity.createdAt,
    updated_at: entity.updatedAt,
})

/** Maps a TypeORM `ProjectConceptEntity` to `ConceptRow`. */
export const conceptRowOf = (entity: ProjectConceptEntity): ConceptRow => ({
    project_id: entity.projectId,
    concept_id: entity.conceptId,
    location: entity.location,
    endpoint: entity.endpoint,
    sample_body: entity.sampleBody,
})

/** Maps a TypeORM `ProjectEvidenceEntity` to `EvidenceDbRow`. */
export const evidenceDbRowOf = (entity: ProjectEvidenceEntity): EvidenceDbRow => ({
    project_id: entity.projectId,
    concept_id: entity.conceptId,
    slot: entity.slot,
    source: entity.source,
    passed: entity.passed,
    ref: entity.ref,
    run_id: entity.runId,
    commit_sha: entity.commitSha,
    detail: entity.detail,
    at: entity.at,
})

/** Maps a TypeORM `ProjectCiRunEntity` to `CiRunRow`. */
export const ciRunRowOf = (entity: ProjectCiRunEntity): CiRunRow => ({
    project_id: entity.projectId,
    run_id: entity.runId,
    commit_sha: entity.commitSha,
    passed: entity.passed,
    received_at: entity.receivedAt,
})

/** Maps a TypeORM `ProjectProbeRunEntity` to `ProbeRunRow`. */
export const probeRunRowOf = (entity: ProjectProbeRunEntity): ProbeRunRow => ({
    project_id: entity.projectId,
    run_id: entity.runId,
    url: entity.url,
    passed: entity.passed,
    results: entity.results,
    at: entity.at,
})

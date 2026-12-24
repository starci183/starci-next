import { randomBytes } from "node:crypto"
import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectProbeTransport, type ProbeTransport } from "@modules/integrations/probe"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import { ProjectConceptEntity } from "./persistence/entities/project-concept.entity"
import { ProjectEntity } from "./persistence/entities/project.entity"
import type { ProjectRow } from "./persistence/project.rows"
import { assertSubscriber } from "./project-access.policy"
import { isListed } from "./project-check-set-lookup.policy"
import { ProjectCheckSetService } from "./project-check-set.service"
import { InjectProjectEntitlement, type ProjectEntitlementPort } from "./project-entitlement.port"
import { projectRowOf } from "./project-entity.mapper"
import {
    endpointOf,
    INPUT_LIMITS,
    kindOf,
    locationOf,
    NAME_MAX,
    optionalTextOf,
    repoUrlOf,
    sampleBodyOf,
    textOf,
    trackOf,
} from "./project-input.policy"
import type {
    CreateProjectParams,
    ProjectLookupParams,
    SetConceptParams,
    UpdateProjectParams,
} from "./project-params.contracts"
import { ProjectReadService } from "./project-read.service"
import { githubRepositoryOf } from "./project-repository.policy"
import { publicTargetOf } from "./project-target.policy"
import type { ConceptView, ProjectDeletedView, ProjectSecretView, ProjectSummaryView } from "./project-view.contracts"
import { projectKindOf } from "./project-view.mapper"

/** A new secret for signing CI results: 32 random bytes as hex. */
const newCiSecret = (): string => randomBytes(32).toString("hex")

/** The deployed address a change names: kept as it is when absent, cleared when empty, else checked to be a public target. */
const deployedUrlOf = (given: string | null, current: string | null): string | null => {
    if (given === null) return current
    return given.trim() === "" ? null : publicTargetOf(given)
}

@Injectable()
/**
 * The writes of the projects capability: a subscriber owns many projects, each of any
 * topic, language and structure and of kind app or agent. This service is the only writer of the project and concept-pointer tables,
 * and the only place a CI secret is made: it is shown once, when the project is created or the secret rotated.
 */
export class ProjectService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectProjectEntitlement() private readonly entitlement: ProjectEntitlementPort,
        @InjectProbeTransport() private readonly probe: ProbeTransport,
        private readonly reads: ProjectReadService,
        private readonly checkSet: ProjectCheckSetService,
    ) {}

    /**
     * Creates a project and answers it with its CI secret, shown this once. Projects are subscription-only: a learner without
     * Premium is refused `PROJECT_PREMIUM_REQUIRED` before anything is written, whatever `freeProjects` says (the setting is what the
     * catalog shows, 0 by default).
     */
    async create(params: CreateProjectParams): Promise<ProjectSecretView> {
        await assertSubscriber(this.entitlement, params.learnerId)
        const kind = kindOf(params.kind)
        const name = textOf(params.name, "name", NAME_MAX)
        const topic = optionalTextOf(params.topic, "topic", INPUT_LIMITS.topic)
        const language = optionalTextOf(params.language, "language", INPUT_LIMITS.language)
        const stack = optionalTextOf(params.stack, "stack", INPUT_LIMITS.stack)
        const track = trackOf(params.track, kind)
        const repoUrl = repoUrlOf(params.repoUrl)
        const repository = githubRepositoryOf(repoUrl)
        const secret = newCiSecret()
        const now = this.clock.now()
        const projectId = await this.entityManager.transaction(async (manager) => {
            const created = await manager.save(
                ProjectEntity,
                manager.create(ProjectEntity, {
                    learnerId: params.learnerId,
                    name,
                    kind,
                    topic,
                    language,
                    stack,
                    track,
                    repoUrl,
                    deployedUrl: null,
                    ciSecret: secret,
                    githubRepository: repository,
                    githubRepositoryId: null,
                    createdAt: now,
                    updatedAt: now,
                }),
            )
            return created.projectId
        })
        const project = await this.reads.summary({ learnerId: params.learnerId, projectId, locale: params.locale })
        return { project, ciSecret: secret }
    }

    /**
     * Changes the name, topic, language, stack, repository or deployed address of a project and answers it. An empty repository
     * address removes the repository with its CI binding in the same statement; a project that was bound also gets a new CI secret
     * there, so a report signed for the removed repository is refused.
     */
    async update(params: UpdateProjectParams): Promise<ProjectSummaryView> {
        const entity = await this.ownedProjectEntity(params.learnerId, params.projectId)
        const repoUrl = repoUrlOf(params.repoUrl)
        const repository = githubRepositoryOf(repoUrl)
        const isRepoKept = params.repoUrl === null
        const nextRepo = isRepoKept ? entity.githubRepository : repository
        const nextRepoId = nextRepo !== null && nextRepo === entity.githubRepository ? entity.githubRepositoryId : null
        const isUnbound = nextRepo === null && entity.githubRepository !== null
        await this.entityManager.update(
            ProjectEntity,
            { projectId: entity.projectId, learnerId: entity.learnerId },
            {
                name: params.name === null ? entity.name : textOf(params.name, "name", NAME_MAX),
                topic: params.topic === null ? entity.topic : optionalTextOf(params.topic, "topic", INPUT_LIMITS.topic),
                language:
                    params.language === null
                        ? entity.language
                        : optionalTextOf(params.language, "language", INPUT_LIMITS.language),
                stack: params.stack === null ? entity.stack : optionalTextOf(params.stack, "stack", INPUT_LIMITS.stack),
                repoUrl: isRepoKept ? entity.repoUrl : repoUrl,
                deployedUrl: await this.deployedUrlChecked(params.deployedUrl, entity.deployedUrl),
                githubRepository: nextRepo,
                githubRepositoryId: nextRepoId,
                ...(isUnbound ? { ciSecret: newCiSecret() } : {}),
                updatedAt: this.clock.now(),
            },
        )
        return this.reads.summary(params)
    }

    /** The deployed address a change names, checked as a target and then against the addresses its host name resolves to. */
    private async deployedUrlChecked(given: string | null, current: string | null): Promise<string | null> {
        const url = deployedUrlOf(given, current)
        if (url === null || url === current) return url
        if (!(await this.probe.isPublicHost(new URL(url).hostname))) {
            throw new ProjectError({ code: ProjectErrorCode.TargetRefused })
        }
        return url
    }

    /** Deletes a project and everything hanging on it; answers its id. */
    async remove(learnerId: string, projectId: string): Promise<ProjectDeletedView> {
        const result = await this.entityManager.delete(ProjectEntity, { projectId, learnerId })
        if ((result.affected ?? 0) === 0) throw new ProjectError({ code: ProjectErrorCode.NotFound })
        return { id: projectId }
    }

    /** Replaces the CI secret of a project and answers the new one, shown this once. */
    async rotateSecret(params: ProjectLookupParams): Promise<ProjectSecretView> {
        const secret = newCiSecret()
        const result = await this.entityManager.update(
            ProjectEntity,
            { projectId: params.projectId, learnerId: params.learnerId },
            { ciSecret: secret, updatedAt: this.clock.now() },
        )
        if ((result.affected ?? 0) === 0) throw new ProjectError({ code: ProjectErrorCode.NotFound })
        return { project: await this.reads.summary(params), ciSecret: secret }
    }

    /** Points a concept of a project at code and at the endpoint the StarCi probes aim at; a field left null stays as it is. */
    async setConcept(params: SetConceptParams): Promise<ConceptView> {
        await assertSubscriber(this.entitlement, params.learnerId)
        const row = await this.ownedProject(params.learnerId, params.projectId)
        const listed = isListed(await this.checkSet.current(), projectKindOf(row), params.conceptId)
        if (!listed) throw new ProjectError({ code: ProjectErrorCode.ConceptNotFound })
        const location = params.location === null ? null : locationOf(params.location)
        const endpoint = params.endpoint === null ? null : endpointOf(params.endpoint)
        const sampleBody = params.sampleBody === null ? null : sampleBodyOf(params.sampleBody)
        const now = this.clock.now()
        const existing = await this.entityManager.findOne(ProjectConceptEntity, {
            where: { projectId: row.project_id, conceptId: params.conceptId },
        })
        if (existing === null) {
            await this.entityManager.save(
                ProjectConceptEntity,
                this.entityManager.create(ProjectConceptEntity, {
                    projectId: row.project_id,
                    conceptId: params.conceptId,
                    location,
                    endpoint,
                    sampleBody,
                    updatedAt: now,
                }),
            )
        } else {
            await this.entityManager.update(
                ProjectConceptEntity,
                { projectId: row.project_id, conceptId: params.conceptId },
                {
                    location: location ?? existing.location,
                    endpoint: endpoint ?? existing.endpoint,
                    sampleBody: sampleBody ?? existing.sampleBody,
                    updatedAt: now,
                },
            )
        }
        return this.reads.concept(params)
    }

    private async ownedProjectEntity(learnerId: string, projectId: string): Promise<ProjectEntity> {
        const entity = await this.entityManager.findOne(ProjectEntity, { where: { learnerId, projectId } })
        if (entity === null) throw new ProjectError({ code: ProjectErrorCode.NotFound })
        return entity
    }

    private async ownedProject(learnerId: string, projectId: string): Promise<ProjectRow> {
        return projectRowOf(await this.ownedProjectEntity(learnerId, projectId))
    }
}

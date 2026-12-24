import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import { ProjectEntity } from "./persistence/entities/project.entity"
import { InjectProjectOptions } from "./project.decorators"
import type { ProjectOptions } from "./project.options"
import type { ProjectRepositoryView, SetProjectRepositoryParams } from "./project-params.contracts"
import { repositoryOf } from "./project-repository.policy"

/** The audience the GitHub Actions OIDC token of a run must name unless the app names another. */
export const DEFAULT_CI_OIDC_AUDIENCE = "starci-next"

@Injectable()
/**
 * The GitHub repository of a learner's project (decision Q-PJ-1): only CI runs whose GitHub OIDC token names this repository are
 * attested proof. Binding another repository forgets the GitHub id the old one was seen with; the id of a bound repository is
 * recorded from its first attested run. The address of the project follows the binding, so a project never holds one without the
 * other. Another learner's project is not found.
 */
export class ProjectRepositoryService {
    private readonly audience: string

    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectProjectOptions() options: ProjectOptions,
    ) {
        this.audience = options.ciOidcAudience ?? DEFAULT_CI_OIDC_AUDIENCE
    }

    /** The binding of the learner's own project, with the audience the workflow asks its OIDC token for. */
    async view(learnerId: string, projectId: string): Promise<ProjectRepositoryView> {
        const project = await this.entityManager.findOne(ProjectEntity, {
            select: { githubRepository: true, githubRepositoryId: true },
            where: { projectId, learnerId },
        })
        return this.viewOf(projectId, project)
    }

    /** Binds the learner's own project to a repository, `owner/name` or a pasted github.com address. */
    async set(params: SetProjectRepositoryParams): Promise<ProjectRepositoryView> {
        const repository = repositoryOf(params.repository)
        const project = await this.entityManager.findOne(ProjectEntity, {
            where: { projectId: params.projectId, learnerId: params.learnerId },
        })
        if (project === null) throw new ProjectError({ code: ProjectErrorCode.NotFound })
        const nextRepoId = project.githubRepository === repository ? project.githubRepositoryId : null
        await this.entityManager.update(
            ProjectEntity,
            { projectId: params.projectId, learnerId: params.learnerId },
            {
                repoUrl: `https://github.com/${repository}`,
                githubRepository: repository,
                githubRepositoryId: nextRepoId,
                updatedAt: this.clock.now(),
            },
        )
        return {
            projectId: params.projectId,
            repository,
            repositoryId: nextRepoId,
            audience: this.audience,
        }
    }

    /** The view of the row a read answered; null means the project is not the learner's. */
    private viewOf(projectId: string, row: ProjectEntity | null): ProjectRepositoryView {
        if (row === null) throw new ProjectError({ code: ProjectErrorCode.NotFound })
        return {
            projectId,
            repository: row.githubRepository,
            repositoryId: row.githubRepositoryId,
            audience: this.audience,
        }
    }
}

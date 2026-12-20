import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import { ProjectCiRunEntity } from "./persistence/entities/project-ci-run.entity"
import { ProjectConceptEntity } from "./persistence/entities/project-concept.entity"
import { ProjectEntity } from "./persistence/entities/project.entity"
import { ProjectEvidenceEntity } from "./persistence/entities/project-evidence.entity"
import { ProjectProbeRunEntity } from "./persistence/entities/project-probe-run.entity"
import { ProjectProofEntity } from "./persistence/entities/project-proof.entity"
import type { CiRunRow, ConceptRow, ProjectRow } from "./persistence/project.rows"
import type { ConceptDefinition, ConceptLessonRef, ProjectSettings } from "./project.contracts"
import { InjectProjectOptions } from "./project.decorators"
import type { ProjectOptions } from "./project.options"
import { learnLessonOf, isComingSoon } from "./project-check-set-lookup.policy"
import { ProjectCheckSetService } from "./project-check-set.service"
import { InjectProjectEntitlement, type ProjectEntitlementPort } from "./project-entitlement.port"
import {
    ciRunRowOf,
    conceptRowOf,
    evidenceDbRowOf,
    probeRunRowOf,
    projectRowOf,
} from "./project-entity.mapper"
import { InjectProjectLessons, type ProjectLessonPort } from "./project-lesson.port"
import type {
    CatalogParams,
    ConceptLookupParams,
    MilestoneLookupParams,
    ProjectListParams,
    ProjectLookupParams,
} from "./project-params.contracts"
import { projectSettingsOf } from "./project-settings.policy"
import { projectStandingOf, type ProjectStanding } from "./project-state.policy"
import {
    projectKindOf,
    toCiRunView,
    toConceptView,
    toEvidenceRows,
    toMilestoneSummaryView,
    toProbeRunView,
    toSummaryView,
} from "./project-view.mapper"
import type {
    ConceptView,
    MilestoneView,
    ProjectCatalogView,
    ProjectSummaryView,
    ProjectView,
    ProvedConceptView,
} from "./project-view.contracts"

/** Everything the views of one project are built from. */
interface ProjectContext {
    /** The project row. */
    readonly row: ProjectRow
    /** Where its milestones and concepts stand. */
    readonly standing: ProjectStanding
    /** The concept pointers by concept id. */
    readonly pointers: ReadonlyMap<string, ConceptRow>
    /** The live lessons by id. */
    readonly lessons: ReadonlyMap<string, ConceptLessonRef>
    /** The newest signed CI run, or null. */
    readonly ciRun: CiRunRow | null
}

@Injectable()
/**
 * The reads of the projects capability: the learner's projects with where every milestone and concept stands, the concept
 * checklist of a milestone with its evidence chips, the catalog of milestones, and the concepts a learner proved for
 * the path engine. Where a concept stands is computed from the append-only evidence, never stored.
 */
export class ProjectReadService {
    private readonly settings: ProjectSettings

    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectProjectEntitlement() private readonly entitlement: ProjectEntitlementPort,
        @InjectProjectLessons() private readonly lessons: ProjectLessonPort,
        private readonly checkSet: ProjectCheckSetService,
        @InjectProjectOptions() options: ProjectOptions,
    ) {
        this.settings = projectSettingsOf(options)
    }

    /** The learner's projects, oldest first, each with its progress. */
    async list(params: ProjectListParams): Promise<ReadonlyArray<ProjectSummaryView>> {
        const entities = await this.entityManager.find(ProjectEntity, {
            where: { learnerId: params.learnerId },
            order: { createdAt: "ASC", projectId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        if (entities.length === 0) return []
        const rows = entities.map((entity) => projectRowOf(entity))
        const projectIds = rows.map((row) => row.project_id)
        const evidenceEntities = await this.latestEvidenceFor(projectIds)
        const ciRunEntities = await this.latestCiRunsFor(projectIds, LIST_ROWS_MAX)
        const ciRuns = ciRunEntities.map((entity) => ciRunRowOf(entity))
        const lessons = await this.lessons.lessons({ locale: params.locale })
        const set = await this.checkSet.current()
        const all = toEvidenceRows(evidenceEntities.map((entity) => evidenceDbRowOf(entity)))
        return rows.map((row) => {
            const own = all.filter((item) => item.projectId === row.project_id)
            const ciRun = ciRuns.find((run) => run.project_id === row.project_id) ?? null
            return toSummaryView(row, projectStandingOf(set, projectKindOf(row), own, new Set(lessons.keys())), ciRun)
        })
    }

    /** One project with its milestones, the last signed CI run, and the last probe run. */
    async get(params: ProjectLookupParams): Promise<ProjectView> {
        const { row, standing, ciRun } = await this.contextOf(params)
        const premium = await this.entitlement.getHasActiveEntitlement(params.learnerId)
        const probeRuns = await this.entityManager
            .createQueryBuilder(ProjectProbeRunEntity, "probeRun")
            .distinctOn(["probeRun.projectId"])
            .where("probeRun.projectId = :projectId", { projectId: row.project_id })
            .orderBy("probeRun.projectId", "ASC")
            .addOrderBy("probeRun.at", "DESC")
            .limit(1)
            .getMany()
        const [probeRun] = probeRuns
        return {
            ...toSummaryView(row, standing, ciRun),
            milestones: standing.milestones.map((milestone) =>
                toMilestoneSummaryView(milestone, params.locale, this.isLocked(milestone.definition.id, premium)),
            ),
            lastCiRun: ciRun === null ? null : toCiRunView(ciRun),
            lastProbeRun: probeRun === undefined ? null : toProbeRunView(probeRunRowOf(probeRun)),
        }
    }

    /**
     * One milestone of a project with its concept checklist. Reading is never refused: a project made before Projects became
     * subscription-only keeps its history. `locked` tells the screen the learner cannot run or send evidence for it (no Premium).
     */
    async milestone(params: MilestoneLookupParams): Promise<MilestoneView> {
        const context = await this.contextOf(params)
        const found = context.standing.milestones.find((candidate) => candidate.definition.id === params.milestoneId)
        if (found === undefined) throw new ProjectError({ code: ProjectErrorCode.MilestoneNotFound })
        const locked = this.isLocked(params.milestoneId, await this.entitlement.getHasActiveEntitlement(params.learnerId))
        return {
            project: toSummaryView(context.row, context.standing, context.ciRun),
            milestone: toMilestoneSummaryView(found, params.locale, locked),
            concepts: found.concepts.map((standing) =>
                toConceptView(
                    standing,
                    context.pointers.get(standing.definition.id),
                    this.lessonOf(context, standing.definition) ?? undefined,
                    params.locale,
                ),
            ),
        }
    }

    /** One concept of a project, as its milestone shows it. */
    async concept(params: ConceptLookupParams): Promise<ConceptView> {
        const context = await this.contextOf(params)
        const standing = context.standing.milestones
            .flatMap((milestone) => milestone.concepts)
            .find((candidate) => candidate.definition.id === params.conceptId)
        if (standing === undefined) throw new ProjectError({ code: ProjectErrorCode.ConceptNotFound })
        return toConceptView(
            standing,
            context.pointers.get(params.conceptId),
            this.lessonOf(context, standing.definition) ?? undefined,
            params.locale,
        )
    }

    /** The project in short, for an answer to a change. */
    async summary(params: ProjectLookupParams): Promise<ProjectSummaryView> {
        const context = await this.contextOf(params)
        return toSummaryView(context.row, context.standing, context.ciRun)
    }

    /** The milestone and concept catalog, for the new-project screen. */
    async catalog(params: CatalogParams): Promise<ProjectCatalogView> {
        const { locale } = params
        const lessons = await this.lessons.lessons({ locale })
        const set = await this.checkSet.current()
        const liveLessons = new Set(lessons.keys())
        return {
            milestones: set.milestones.map((milestone) => ({
                id: milestone.id,
                title: milestone.title[locale],
                concepts: milestone.concepts,
                free: this.settings.freeMilestones.includes(milestone.id),
            })),
            concepts: set.concepts.map((concept) => ({
                id: concept.id,
                label: concept.label[locale],
                kind: concept.kind,
                requires: concept.requires,
                probes: concept.probes,
                comingSoon: isComingSoon(concept, liveLessons),
            })),
            freeProjects: this.settings.freeProjects,
        }
    }

    /** The concepts a learner proved in any of their projects, first proof first: the read a path engine counts once per concept. */
    async provedConcepts(learnerId: string): Promise<ReadonlyArray<ProvedConceptView>> {
        const rows = await this.entityManager
            .createQueryBuilder(ProjectProofEntity, "proof")
            .innerJoin(ProjectEntity, "project", "project.projectId = proof.projectId")
            .where("project.learnerId = :learnerId", { learnerId })
            .andWhere("proof.subject LIKE :prefix", { prefix: "concept:%" })
            .orderBy("proof.provedAt", "ASC")
            .addOrderBy("proof.projectId", "ASC")
            .addOrderBy("proof.subject", "ASC")
            .limit(LIST_ROWS_MAX)
            .getMany()
        return rows.map((row) => ({
            projectId: row.projectId,
            conceptId: row.subject.slice(8),
            provedAt: row.provedAt.toISOString(),
        }))
    }

    /** Reads the project of a learner and where it stands; a project that is not theirs is not found. */
    private async contextOf(params: ProjectLookupParams): Promise<ProjectContext> {
        const entity = await this.entityManager.findOne(ProjectEntity, {
            where: { learnerId: params.learnerId, projectId: params.projectId },
        })
        if (entity === null) throw new ProjectError({ code: ProjectErrorCode.NotFound })
        const row = projectRowOf(entity)
        const evidenceEntities = await this.latestEvidenceFor([row.project_id])
        const pointerEntities = await this.entityManager.find(ProjectConceptEntity, {
            where: { projectId: row.project_id },
            take: LIST_ROWS_MAX,
        })
        const ciRuns = await this.latestCiRunsFor([row.project_id], 1)
        const lessons = await this.lessons.lessons({ locale: params.locale })
        const set = await this.checkSet.current()
        const standing = projectStandingOf(
            set,
            projectKindOf(row),
            toEvidenceRows(evidenceEntities.map((item) => evidenceDbRowOf(item))),
            new Set(lessons.keys()),
        )
        return {
            ciRun: ciRuns[0] === undefined ? null : ciRunRowOf(ciRuns[0]),
            row,
            standing,
            pointers: new Map(pointerEntities.map((pointer) => [pointer.conceptId, conceptRowOf(pointer)])),
            lessons,
        }
    }

    private latestEvidenceFor(projectIds: ReadonlyArray<string>): Promise<ReadonlyArray<ProjectEvidenceEntity>> {
        return this.entityManager
            .createQueryBuilder(ProjectEvidenceEntity, "evidence")
            .distinctOn(["evidence.projectId", "evidence.conceptId", "evidence.slot", "evidence.source", "evidence.ref"])
            .where("evidence.projectId IN (:...projectIds)", { projectIds })
            .orderBy("evidence.projectId", "ASC")
            .addOrderBy("evidence.conceptId", "ASC")
            .addOrderBy("evidence.slot", "ASC")
            .addOrderBy("evidence.source", "ASC")
            .addOrderBy("evidence.ref", "ASC")
            .addOrderBy("evidence.at", "DESC")
            .addOrderBy("evidence.evidenceId", "ASC")
            .limit(LIST_ROWS_MAX)
            .getMany()
    }

    private latestCiRunsFor(projectIds: ReadonlyArray<string>, limit: number): Promise<ReadonlyArray<ProjectCiRunEntity>> {
        return this.entityManager
            .createQueryBuilder(ProjectCiRunEntity, "ciRun")
            .distinctOn(["ciRun.projectId"])
            .where("ciRun.projectId IN (:...projectIds)", { projectIds })
            .orderBy("ciRun.projectId", "ASC")
            .addOrderBy("ciRun.receivedAt", "DESC")
            .limit(limit)
            .getMany()
    }

    private lessonOf(context: ProjectContext, definition: ConceptDefinition): ConceptLessonRef | null {
        const lessonId = learnLessonOf(definition, new Set(context.lessons.keys()))
        return lessonId === null ? null : (context.lessons.get(lessonId) ?? null)
    }

    private isLocked(milestoneId: string, premium: boolean): boolean {
        return !premium && !this.settings.freeMilestones.includes(milestoneId)
    }
}

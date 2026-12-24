import { createHash } from "node:crypto"
import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import { criteriaOf } from "./lesson-rubric.policy"
import { ProjectConceptEntity } from "./persistence/entities/project-concept.entity"
import { ProjectEntity } from "./persistence/entities/project.entity"
import { ProjectEvidenceEntity } from "./persistence/entities/project-evidence.entity"
import { assertSubscriber } from "./project-access.policy"
import type { ConceptView } from "./project-view.contracts"
import type { ExplainConceptParams } from "./project-params.contracts"
import type { ProjectSettings } from "./project.contracts"
import { InjectProjectOptions } from "./project.decorators"
import type { ProjectOptions } from "./project.options"
import { conceptIn, isListed, learnLessonOf } from "./project-check-set-lookup.policy"
import { ProjectCheckSetService } from "./project-check-set.service"
import { InjectProjectCoach, type ProjectCoach } from "./project-coach.port"
import { codeReadMean, codeReadPassed } from "./project-coach.policy"
import { InjectProjectEntitlement, type ProjectEntitlementPort } from "./project-entitlement.port"
import { projectRowOf } from "./project-entity.mapper"
import { ProjectEvidenceService } from "./project-evidence.service"
import { excerptOf, explanationOf, locationOf } from "./project-input.policy"
import { InjectProjectLessons, type ProjectLessonPort } from "./project-lesson.port"
import { ProjectReadService } from "./project-read.service"
import { projectSettingsOf } from "./project-settings.policy"
import { projectKindOf } from "./project-view.mapper"

@Injectable()
/**
 * The AI teacher reading a learner's code (proof for structure concepts): the learner points to the code of a concept and writes
 * two or three sentences; the teacher grades them with the rubric of the matching Essentials lesson through the coach port, with the
 * excerpt and the explanation fenced as untrusted data and any secret-like excerpt refused before a provider call. It needs Premium,
 * and a learner gets a fixed number of reads a day.
 */
export class ProjectCodeReadService {
    private readonly settings: ProjectSettings

    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectProjectEntitlement() private readonly entitlement: ProjectEntitlementPort,
        @InjectProjectOptions() options: ProjectOptions,
        @InjectProjectLessons() private readonly lessons: ProjectLessonPort,
        @InjectProjectCoach() private readonly coach: ProjectCoach,
        private readonly evidence: ProjectEvidenceService,
        private readonly reads: ProjectReadService,
        private readonly checkSet: ProjectCheckSetService,
    ) {
        this.settings = projectSettingsOf(options)
    }

    /**
     * Grades one explanation of a concept against the code the learner points to and answers the concept as it now stands. The
     * grade is stored as `code-read` evidence of the AI teacher (a pass is proof); a read that falls below the bar is kept as a
     * failing result with the teacher's question. A concept whose lesson or rubric is not written yet is PROJECT_CONCEPT_NOT_READY; a
     * rubric that has not reached this service is PROJECT_LESSON_UNAVAILABLE.
     */
    async read(params: ExplainConceptParams): Promise<ConceptView> {
        await assertSubscriber(this.entitlement, params.learnerId)
        const entity = await this.entityManager.findOne(ProjectEntity, {
            where: { learnerId: params.learnerId, projectId: params.projectId },
        })
        if (entity === null) throw new ProjectError({ code: ProjectErrorCode.NotFound })
        const project = projectRowOf(entity)
        const set = await this.checkSet.current()
        const definition = conceptIn(set, params.conceptId)
        const listed = isListed(set, projectKindOf(project), params.conceptId)
        if (definition === null || !listed) throw new ProjectError({ code: ProjectErrorCode.ConceptNotFound })
        const location = locationOf(params.location)
        const excerpt = excerptOf(params.excerpt)
        const explanation = explanationOf(params.explanation)
        const live = await this.lessons.lessons({ locale: params.locale })
        const lessonId = learnLessonOf(definition, new Set(live.keys()))
        const lesson = lessonId === null ? undefined : live.get(lessonId)
        const rubric = await criteriaOf(this.lessons, lesson, params.locale)
        if (rubric.length === 0) throw new ProjectError({ code: ProjectErrorCode.ConceptNotReady })
        const now = this.clock.now()
        const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
        const total = await this.entityManager
            .createQueryBuilder(ProjectEvidenceEntity, "evidence")
            .innerJoin(ProjectEntity, "project", "project.projectId = evidence.projectId")
            .where("project.learnerId = :learnerId", { learnerId: params.learnerId })
            .andWhere("evidence.source = :source", { source: "ai" })
            .andWhere("evidence.at >= :since", { since: dayStart })
            .getCount()
        if (total >= this.settings.codeReadsPerDay) {
            throw new ProjectError({ code: ProjectErrorCode.CodeReadLimit })
        }
        const grade = await this.coach.read({
            requestId: `read-${now.getTime()}`,
            locale: params.locale,
            concept: definition.label[params.locale],
            rubric,
            location,
            excerpt,
            explanation,
            timeoutMs: this.settings.codeReadTimeoutMs,
        })
        const passed = codeReadPassed(grade)
        await this.entityManager.transaction(async (manager) => {
            await this.evidence.append(manager, project.project_id, [
                {
                    conceptId: params.conceptId,
                    slot: "code-read",
                    source: "ai",
                    passed,
                    ref: location,
                    runId: `read-${now.getTime()}`,
                    commitSha: null,
                    detail: {
                        reason: passed ? "read-passed" : "read-below-bar",
                        facts: { mean: Math.round(codeReadMean(grade) * 100) / 100 },
                        levels: grade.criteria,
                        excerptHash: createHash("sha256").update(excerpt).digest("hex"),
                        question: grade.question,
                    },
                    at: now,
                },
            ])
            await this.upsertConceptLocation(manager, project.project_id, params.conceptId, location, now)
        })
        await this.evidence.settle(project, [])
        return this.reads.concept(params)
    }

    private async upsertConceptLocation(
        manager: EntityManager,
        projectId: string,
        conceptId: string,
        location: string,
        now: Date,
    ): Promise<void> {
        const existing = await manager.findOne(ProjectConceptEntity, { where: { projectId, conceptId } })
        if (existing === null) {
            await manager.save(
                ProjectConceptEntity,
                manager.create(ProjectConceptEntity, {
                    projectId,
                    conceptId,
                    location,
                    endpoint: null,
                    sampleBody: null,
                    updatedAt: now,
                }),
            )
            return
        }
        await manager.update(ProjectConceptEntity, { projectId, conceptId }, { location, updatedAt: now })
    }
}

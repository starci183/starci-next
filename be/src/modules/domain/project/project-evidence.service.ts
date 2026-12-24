import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { EssentialsExperienceService, InjectExperienceProducer, type ExperienceProducer } from "@modules/domain/career"
import { CareerNotificationRequestedEvent } from "@modules/events/career"
import type { MessageBus } from "@modules/integrations/bus"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { eachInOrder, isRecord } from "@modules/platform/primitives"
import { ProjectCiRunEntity } from "./persistence/entities/project-ci-run.entity"
import { ProjectEvidenceEntity } from "./persistence/entities/project-evidence.entity"
import { ProjectProbeRunEntity } from "./persistence/entities/project-probe-run.entity"
import { ProjectProofEntity } from "./persistence/entities/project-proof.entity"
import type { ProbeRunRow, ProjectRow } from "./persistence/project.rows"
import type { EvidenceInput, EvidenceRow } from "./project.contracts"
import { InjectProjectBus } from "./project.decorators"
import { ProjectLogEvent } from "./project.log-events"
import type { CiReceipt, CiRunRecord } from "./project-params.contracts"
import {
    deployedExperienceOf,
    experienceSubjectOf,
    milestoneExperienceOf,
    type ExperienceSubject,
} from "./project-experience.policy"
import { InjectProjectEntitlement, type ProjectEntitlementPort } from "./project-entitlement.port"
import { evidenceDbRowOf, probeRunRowOf } from "./project-entity.mapper"
import { InjectProjectLessons, type ProjectLessonPort } from "./project-lesson.port"
import { ProjectCheckSetService } from "./project-check-set.service"
import { conceptIn, learnLessonOf, type ProjectCatalog } from "./project-check-set-lookup.policy"
import { projectStandingOf, type ProjectStanding } from "./project-state.policy"
import { InjectProjectStreak, type ProjectStreakPort } from "./project-streak.port"
import { projectKindOf, toEvidenceRows } from "./project-view.mapper"

/** A proof that may be claimed once, with what to do the first time. */
interface ProofEffect {
    /** `concept:<id>`, `milestone:<id>` or `deployed`. */
    readonly subject: string
    /** Whether the rest of the app can take the proof now; absent, always. A proof that cannot be handed on is claimed at a later settle. */
    readonly isReady?: () => Promise<boolean>
    /** Hands the rest of the app what it wants of the proof. */
    readonly run: () => Promise<void>
}

/** What the effects of a proof are built from. */
interface ProofContext {
    /** The project. */
    readonly project: ProjectRow
    /** Where it stands. */
    readonly standing: ProjectStanding
    /** The latest results. */
    readonly rows: ReadonlyArray<EvidenceRow>
    /** The newest probe run, or null. */
    readonly probeRun: ProbeRunRow | null
    /** The check set the standing was computed from. */
    readonly set: ProjectCatalog
    /** The ids of the live lessons. */
    readonly lessonIds: ReadonlySet<string>
}

const CONCEPT_PREFIX = "concept:"
const MILESTONE_PREFIX = "milestone:"
const DEPLOYED = "deployed"

const rawLengthOf = (raw: unknown): number => (Array.isArray(raw) ? raw.length : 0)

const rawSubjectsOf = (raw: unknown): ReadonlyArray<string> => {
    if (!Array.isArray(raw)) return []
    const out: Array<string> = []
    for (const row of raw) {
        if (isRecord(row) && typeof row["subject"] === "string") out.push(row["subject"])
    }
    return out
}

@Injectable()
/**
 * Appends the results every source reports (the machine over the relay, signed CI, a server probe, the AI teacher) and settles what
 * they prove. Evidence is append-only: a run reports a result once, and where a concept stands is always computed from the latest
 * results. Settling claims each newly proved concept, milestone and deployment once, and only then hands the rest of the app what it
 * wants: the experience item (CV lines come from the projects shard), the notification and the streak action of a run. A failing
 * side effect is logged and never undoes the proof.
 */
export class ProjectEvidenceService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
        @InjectProjectLessons() private readonly lessons: ProjectLessonPort,
        @InjectExperienceProducer() private readonly experiences: ExperienceProducer,
        private readonly essentials: EssentialsExperienceService,
        @InjectProjectBus() private readonly bus: MessageBus,
        @InjectProjectStreak() private readonly streak: ProjectStreakPort,
        @InjectProjectEntitlement() private readonly entitlement: ProjectEntitlementPort,
        private readonly checkSet: ProjectCheckSetService,
    ) {}

    /** Appends results in the caller's transaction; a result the same run already reported adds nothing. Answers how many were new. */
    async append(manager: EntityManager, projectId: string, inputs: ReadonlyArray<EvidenceInput>): Promise<number> {
        if (inputs.length === 0) return 0
        const existing = await manager.find(ProjectEvidenceEntity, {
            where: { projectId },
            take: LIST_ROWS_MAX,
        })
        const seen = new Set(
            existing.map((row) => `${row.conceptId}\0${row.slot}\0${row.source}\0${row.runId ?? ""}\0${row.ref}`),
        )
        const fresh: Array<ProjectEvidenceEntity> = []
        for (const input of inputs) {
            const key = `${input.conceptId}\0${input.slot}\0${input.source}\0${input.runId ?? ""}\0${input.ref}`
            if (seen.has(key)) continue
            seen.add(key)
            fresh.push(
                Object.assign(new ProjectEvidenceEntity(), {
                    projectId,
                    conceptId: input.conceptId,
                    slot: input.slot,
                    source: input.source,
                    passed: input.passed,
                    ref: input.ref,
                    runId: input.runId,
                    commitSha: input.commitSha,
                    detail: { ...input.detail },
                    at: input.at,
                }),
            )
        }
        if (fresh.length > 0) await manager.save(ProjectEvidenceEntity, fresh)
        return fresh.length
    }

    /** Records a signed CI run once per run id, with its attestation, together with its results; a replay of the run id adds nothing. */
    recordCiRun(run: CiRunRecord): Promise<CiReceipt> {
        return this.entityManager.transaction(async (manager): Promise<CiReceipt> => {
            const recorded = await manager
                .createQueryBuilder(ProjectCiRunEntity, "ciRun")
                .insert()
                .into(ProjectCiRunEntity)
                .values({
                    projectId: run.projectId,
                    runId: run.runId,
                    commitSha: run.commit,
                    passed: run.passed,
                    receivedAt: this.clock.now(),
                    attestation: run.attestation,
                })
                .orIgnore()
                .returning("run_id")
                .execute()
            if (rawLengthOf(recorded.raw) === 0) return { duplicate: true, added: 0 }
            return { duplicate: false, added: await this.append(manager, run.projectId, run.results) }
        })
    }

    /**
     * Recomputes where the project stands after new results and acts on what is newly proved. Call it after the transaction that
     * appended the results has committed. `streakActionIds` are the runs that count as a meaningful `project-run` action.
     */
    async settle(project: ProjectRow, streakActionIds: ReadonlyArray<string>): Promise<void> {
        // Defence in depth: a learner without Premium never has a proof claimed, an experience line made or a streak action counted.
        if (!(await this.entitlement.getHasActiveEntitlement(project.learner_id))) return
        const evidence = await this.entityManager
            .createQueryBuilder(ProjectEvidenceEntity, "evidence")
            .distinctOn([
                "evidence.projectId",
                "evidence.conceptId",
                "evidence.slot",
                "evidence.source",
                "evidence.ref",
            ])
            .where("evidence.projectId = :projectId", { projectId: project.project_id })
            .orderBy("evidence.projectId", "ASC")
            .addOrderBy("evidence.conceptId", "ASC")
            .addOrderBy("evidence.slot", "ASC")
            .addOrderBy("evidence.source", "ASC")
            .addOrderBy("evidence.ref", "ASC")
            .addOrderBy("evidence.at", "DESC")
            .addOrderBy("evidence.evidenceId", "ASC")
            .limit(LIST_ROWS_MAX)
            .getMany()
        const probeRuns = await this.entityManager
            .createQueryBuilder(ProjectProbeRunEntity, "probeRun")
            .distinctOn(["probeRun.projectId"])
            .where("probeRun.projectId = :projectId", { projectId: project.project_id })
            .orderBy("probeRun.projectId", "ASC")
            .addOrderBy("probeRun.at", "DESC")
            .limit(1)
            .getMany()
        const lessons = await this.lessons.lessons({ locale: "vi" })
        const rows = toEvidenceRows(evidence.map((item) => evidenceDbRowOf(item)))
        const set = await this.checkSet.current()
        const lessonIds = new Set(lessons.keys())
        const standing = projectStandingOf(set, projectKindOf(project), rows, lessonIds)
        const probeRun = probeRuns[0] === undefined ? null : probeRunRowOf(probeRuns[0])
        const candidates = await this.readyOf(this.effectsOf({ project, standing, rows, probeRun, set, lessonIds }))
        const claimed = await this.claimSubjects(project.project_id, candidates)
        const fresh = new Set(claimed)
        await eachInOrder(
            candidates.filter((candidate) => fresh.has(candidate.subject)),
            (candidate) => this.guarded(candidate.subject, candidate.run),
        )
        await eachInOrder(streakActionIds, (actionId) =>
            this.guarded(actionId, async () => {
                await this.streak.recordAction({
                    learnerId: project.learner_id,
                    kind: "project-run",
                    ref: actionId,
                })
            }),
        )
    }

    /** The proofs the rest of the app can take now: one claimed before its lesson can be read would lose its experience item. */
    private async readyOf(effects: ReadonlyArray<ProofEffect>): Promise<ReadonlyArray<ProofEffect>> {
        const ready = await Promise.all(effects.map((effect) => effect.isReady?.() ?? Promise.resolve(true)))
        return effects.filter((_effect, index) => ready[index] === true)
    }

    private async claimSubjects(
        projectId: string,
        candidates: ReadonlyArray<ProofEffect>,
    ): Promise<ReadonlyArray<string>> {
        if (candidates.length === 0) return []
        const now = this.clock.now()
        const inserted = await this.entityManager
            .createQueryBuilder(ProjectProofEntity, "proof")
            .insert()
            .into(ProjectProofEntity)
            .values(candidates.map((candidate) => ({ projectId, subject: candidate.subject, provedAt: now })))
            .orIgnore()
            .returning("subject")
            .execute()
        return rawSubjectsOf(inserted.raw)
    }

    /** The proofs the project stands on now, each with what to do the first time it is claimed. */
    private effectsOf(context: ProofContext): ReadonlyArray<ProofEffect> {
        const subject: ExperienceSubject = experienceSubjectOf(context.project)
        return [
            ...this.conceptEffectsOf(context),
            ...this.milestoneEffectsOf(context, subject),
            ...this.deployedEffectOf(context.project, context.probeRun, subject),
        ]
    }

    private conceptEffectsOf(context: ProofContext): ReadonlyArray<ProofEffect> {
        const { project, standing, set, lessonIds } = context
        const taught = standing.provedConceptIds.flatMap((id) => {
            const definition = conceptIn(set, id)
            const lessonId = definition === null ? null : learnLessonOf(definition, lessonIds)
            return lessonId === null ? [] : [{ id, lessonId }]
        })
        return taught.map(({ id, lessonId }): ProofEffect => ({
            subject: `${CONCEPT_PREFIX}${id}`,
            isReady: () => this.essentials.isReady({ learnerId: project.learner_id, lessonId }),
            run: async () => {
                await this.essentials.record({
                    learnerId: project.learner_id,
                    lessonId,
                    project: { projectId: project.project_id, title: project.name, language: project.language },
                })
            },
        }))
    }

    private milestoneEffectsOf(context: ProofContext, subject: ExperienceSubject): ReadonlyArray<ProofEffect> {
        const { project, standing, rows, set } = context
        return standing.milestones
            .filter((milestone) => milestone.state === "done")
            .map(({ definition }): ProofEffect => ({
                subject: `${MILESTONE_PREFIX}${definition.id}`,
                run: async () => {
                    const own = rows.filter((row) => definition.concepts.includes(row.conceptId))
                    await this.experiences.produce(
                        milestoneExperienceOf({
                            subject,
                            milestone: definition,
                            rows: own,
                            concepts: set.concepts,
                            at: this.clock.now(),
                        }),
                    )
                    const milestoneDedupeKey = `project.milestone-proved:${project.project_id}:${definition.id}`
                    await this.bus.publish(
                        CareerNotificationRequestedEvent.create(
                            {
                                learnerId: project.learner_id,
                                kind: "project.milestone-proved",
                                params: { project: project.name, milestone: definition.id },
                                link: `/projects/${project.project_id}/${definition.id}`,
                            },
                            milestoneDedupeKey,
                        ),
                        this.entityManager,
                        milestoneDedupeKey,
                    )
                },
            }))
    }

    private deployedEffectOf(
        project: ProjectRow,
        probeRun: ProbeRunRow | null,
        subject: ExperienceSubject,
    ): ReadonlyArray<ProofEffect> {
        if (probeRun?.passed !== true) return []
        return [
            {
                subject: DEPLOYED,
                run: async () => {
                    await this.experiences.produce(
                        deployedExperienceOf({
                            subject,
                            runId: probeRun.run_id,
                            url: probeRun.url,
                            at: probeRun.at,
                        }),
                    )
                    const deployedDedupeKey = `project.deployed:${project.project_id}`
                    await this.bus.publish(
                        CareerNotificationRequestedEvent.create(
                            {
                                learnerId: project.learner_id,
                                kind: "project.deployed",
                                params: { project: project.name },
                                link: `/projects/${project.project_id}`,
                            },
                            deployedDedupeKey,
                        ),
                        this.entityManager,
                        deployedDedupeKey,
                    )
                },
            },
        ]
    }

    /** Runs one side effect of a proof; a failure is logged with the subject and goes no further. */
    private async guarded(subject: string, effect: () => Promise<void>): Promise<void> {
        try {
            await effect()
        } catch (cause) {
            this.logger.warn(ProjectLogEvent.ProofEffectFailed, {
                subject,
                error: cause instanceof Error ? cause.name : "unknown",
            })
        }
    }
}

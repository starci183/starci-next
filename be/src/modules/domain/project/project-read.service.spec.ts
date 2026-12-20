import { Test } from "@nestjs/testing"
import { fixtureCheckSet } from "@tests/fixtures/builders/check-set.builder"
import { builder, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import {
    ciRunRowOf,
    conceptRowOf,
    evidenceDbRowOf,
    probeRunRowOf,
    PROJECT_ID,
    PROJECT_LEARNER,
    projectRowOf,
} from "@tests/fixtures/builders/project.builder"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { ProjectCiRunEntity } from "./persistence/entities/project-ci-run.entity"
import { ProjectConceptEntity } from "./persistence/entities/project-concept.entity"
import { ProjectEntity } from "./persistence/entities/project.entity"
import { ProjectEvidenceEntity } from "./persistence/entities/project-evidence.entity"
import { ProjectProbeRunEntity } from "./persistence/entities/project-probe-run.entity"
import { ProjectProofEntity } from "./persistence/entities/project-proof.entity"
import type { ConceptLessonRef } from "./project.contracts"
import { PROJECT_OPTIONS } from "./project.decorators"
import type { ProjectOptions } from "./project.options"
import { ProjectCheckSetService } from "./project-check-set.service"
import { PROJECT_ENTITLEMENT, type ProjectEntitlementPort } from "./project-entitlement.port"
import type { ProjectLessonPort } from "./project-lesson.port"
import { PROJECT_LESSONS } from "./project-lesson.port"
import { ProjectReadService } from "./project-read.service"

const LESSONS = new Map<string, ConceptLessonRef>(
    ["idempotent-retry", "request-response-lifecycle", "health-probe-semantics", "unit-testing-behavior"].map((id) => [
        id,
        { id, version: "v1", title: id, topicId: "topic" },
    ]),
)

const toProjectEntity = (row: ReturnType<typeof projectRowOf>): ProjectEntity =>
    Object.assign(new ProjectEntity(), {
        projectId: row.project_id,
        learnerId: row.learner_id,
        name: row.name,
        kind: row.kind,
        topic: row.topic,
        language: row.language,
        stack: row.stack,
        track: row.track,
        repoUrl: row.repo_url,
        deployedUrl: row.deployed_url,
        ciSecret: row.ci_secret,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    })

const toEvidenceEntity = (row: ReturnType<typeof evidenceDbRowOf>): ProjectEvidenceEntity =>
    Object.assign(new ProjectEvidenceEntity(), {
        projectId: row.project_id,
        conceptId: row.concept_id,
        slot: row.slot,
        source: row.source,
        passed: row.passed,
        ref: row.ref,
        runId: row.run_id,
        commitSha: row.commit_sha,
        detail: row.detail,
        at: row.at,
    })

const toConceptEntity = (row: ReturnType<typeof conceptRowOf>): ProjectConceptEntity =>
    Object.assign(new ProjectConceptEntity(), {
        projectId: row.project_id,
        conceptId: row.concept_id,
        location: row.location,
        endpoint: row.endpoint,
        sampleBody: row.sample_body,
    })

const toCiRunEntity = (row: ReturnType<typeof ciRunRowOf>): ProjectCiRunEntity =>
    Object.assign(new ProjectCiRunEntity(), {
        projectId: row.project_id,
        runId: row.run_id,
        commitSha: row.commit_sha,
        passed: row.passed,
        receivedAt: row.received_at,
    })

const toProbeRunEntity = (row: ReturnType<typeof probeRunRowOf>): ProjectProbeRunEntity =>
    Object.assign(new ProjectProbeRunEntity(), {
        projectId: row.project_id,
        runId: row.run_id,
        url: row.url,
        passed: row.passed,
        results: row.results,
        at: row.at,
    })

interface World {
    readonly projects?: ReadonlyArray<ReturnType<typeof projectRowOf>>
    readonly evidence?: ReadonlyArray<ReturnType<typeof evidenceDbRowOf>>
    readonly premium?: boolean
    readonly noRuns?: boolean
    readonly provedOnly?: boolean
    /** How many one-project reads (milestone, concept, summary) the spec makes; each reads the evidence, then the CI runs. */
    readonly projectReads?: number
}

const build = async (world: World = {}, options: ProjectOptions = { freeMilestones: ["bf-http-foundation"] }) => {
    const projects = (world.projects ?? [projectRowOf()]).map((row) => toProjectEntity(row))
    const evidenceEntities = (world.evidence ?? []).map((row) => toEvidenceEntity(row))
    const conceptEntities = [toConceptEntity(conceptRowOf({ concept_id: "request-response-lifecycle" }))]
    const ciRuns = world.noRuns === true ? [] : [toCiRunEntity(ciRunRowOf())]
    const probeRuns = world.noRuns === true ? [] : [toProbeRunEntity(probeRunRowOf())]
    const proofs = [
        Object.assign(new ProjectProofEntity(), {
            projectId: PROJECT_ID,
            subject: "concept:unit-testing-behavior",
            provedAt: new Date("2026-11-05T00:00:00.000Z"),
        }),
    ]
    const em = mockEntityManager({
        find: [
            [ProjectEntity, projects],
            [ProjectConceptEntity, conceptEntities],
        ],
        findOne: [ProjectEntity, projects[0] ?? null],
    })
    const projectReadAnswers = Array.from({ length: world.projectReads ?? 0 }, () => [
        { getMany: evidenceEntities },
        { getMany: ciRuns },
    ]).flat()
    const queryAnswers =
        world.provedOnly === true
            ? [{ getMany: proofs }]
            : world.projectReads === undefined
              ? [{ getMany: evidenceEntities }, { getMany: ciRuns }, { getMany: probeRuns }]
              : projectReadAnswers
    queueQueryBuilders(em, queryAnswers)
    const entitlement = mock<ProjectEntitlementPort>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(world.premium ?? false)
    const lessons = mock<ProjectLessonPort>()
    lessons.lessons.mockResolvedValue(LESSONS)
    const checkSet = mock<ProjectCheckSetService>()
    checkSet.current.mockResolvedValue(fixtureCheckSet())
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectReadService,
            { provide: ProjectCheckSetService, useValue: checkSet },
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: PROJECT_ENTITLEMENT, useValue: entitlement },
            { provide: PROJECT_LESSONS, useValue: lessons },
            { provide: PROJECT_OPTIONS, useValue: builder<ProjectOptions>({})(options) },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectReadService), em, entitlement, lessons }
}

const LOOKUP = { learnerId: PROJECT_LEARNER, projectId: PROJECT_ID, locale: "en" } as const

const proofRows = () => [
    evidenceDbRowOf({ concept_id: "request-response-lifecycle", slot: "test" }),
    evidenceDbRowOf({
        concept_id: "request-response-lifecycle",
        slot: "probe",
        source: "server-probe",
        ref: "invalid-input",
        run_id: "p1",
    }),
]

describe("ProjectReadService list", () => {
    it("answers nothing for a learner with no project, without reading evidence", async () => {
        const { service, em } = await build({ projects: [] })

        await expect(service.list({ learnerId: PROJECT_LEARNER, locale: "en" })).resolves.toEqual([])
        expect(em.createQueryBuilder).not.toHaveBeenCalled()
    })

    it("shows each project with the concepts proved in it", async () => {
        const { service } = await build({ evidence: proofRows() })

        const [project] = await service.list({ learnerId: PROJECT_LEARNER, locale: "en" })

        expect(project).toMatchObject({
            id: PROJECT_ID,
            provedConceptCount: 1,
            conceptCount: 10,
            currentMilestoneId: "bf-http-foundation",
            practisingConceptCount: 0,
            latestCiStatus: "passed",
        })
        expect(project?.latestCiAt).toBe(ciRunRowOf().received_at.toISOString())
    })
})

describe("ProjectReadService get", () => {
    it("shows the milestones with their lock, the last CI run and the last probe run", async () => {
        const { service } = await build({ evidence: proofRows() })

        const project = await service.get(LOOKUP)

        expect(project.milestones[0]).toMatchObject({ id: "bf-http-foundation", locked: false, provedCount: 1 })
        expect(project.milestones[1]).toMatchObject({ id: "bf-data-and-cache", locked: true })
        expect(project).toMatchObject({
            lastCiRun: { runId: "run-1", commit: "abc1234" },
            lastProbeRun: { passed: true },
            practisingConceptCount: 0,
        })
    })

    it("unlocks every milestone for Premium", async () => {
        const { service } = await build({ premium: true })

        const project = await service.get(LOOKUP)

        expect(project.milestones.every((milestone) => !milestone.locked)).toBe(true)
    })

    it("shows no CI run and no probe run before the first", async () => {
        const { service } = await build({ noRuns: true })

        await expect(service.get(LOOKUP)).resolves.toMatchObject({ lastCiRun: null, lastProbeRun: null })
    })

    it("does not find a project that is not the learner's", async () => {
        const { service } = await build({ projects: [] })

        await expect(service.get(LOOKUP)).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" })
    })
})

describe("ProjectReadService milestone", () => {
    it("shows the concept checklist of a free milestone with its pointers and lessons", async () => {
        const { service } = await build({ evidence: proofRows() })

        const view = await service.milestone({ ...LOOKUP, milestoneId: "bf-http-foundation" })

        expect(view.milestone).toMatchObject({ id: "bf-http-foundation", provedCount: 1, locked: false })
        expect(view.concepts.map((concept) => concept.id)).toEqual([
            "request-response-lifecycle",
            "health-probe-semantics",
            "error-contract",
            "unit-testing-behavior",
        ])
        expect(view.concepts[0]).toMatchObject({
            state: "proved",
            endpoint: "POST /bookings",
            lesson: { id: "request-response-lifecycle" },
        })
        expect(view.concepts[1]).toMatchObject({ endpoint: null })
    })

    it("shows a milestone past the free ones read-only without Premium, and knows only the milestones of the project's kind", async () => {
        const free = await build()
        const premium = await build({ premium: true, projectReads: 2 })

        await expect(free.service.milestone({ ...LOOKUP, milestoneId: "bf-data-and-cache" })).resolves.toMatchObject({
            milestone: { locked: true },
        })
        await expect(premium.service.milestone({ ...LOOKUP, milestoneId: "bf-data-and-cache" })).resolves.toMatchObject(
            {
                milestone: { locked: false },
            },
        )
        await expect(premium.service.milestone({ ...LOOKUP, milestoneId: "agent-mindset" })).rejects.toMatchObject({
            code: "PROJECT_MILESTONE_NOT_FOUND",
        })
    })
})

describe("ProjectReadService concept and summary", () => {
    it("shows one concept of a project, and refuses a concept it does not list", async () => {
        const { service } = await build({ projectReads: 2 })

        await expect(service.concept({ ...LOOKUP, conceptId: "idempotent-retry" })).resolves.toMatchObject({
            id: "idempotent-retry",
        })
        await expect(service.concept({ ...LOOKUP, conceptId: "agent-harness-control-loop" })).rejects.toMatchObject({
            code: "PROJECT_CONCEPT_NOT_FOUND",
        })
    })

    it("shows the project in short", async () => {
        const { service } = await build()

        await expect(service.summary(LOOKUP)).resolves.toMatchObject({ id: PROJECT_ID, name: "Clinic booking" })
    })
})

describe("ProjectReadService catalog", () => {
    it("lists the milestones with the free ones, the concepts still being written", async () => {
        const { service } = await build({}, { freeMilestones: ["bf-safe-and-reliable"], freeProjects: 2 })

        const catalog = await service.catalog({ locale: "en" })

        expect(catalog.milestones.find((milestone) => milestone.id === "bf-safe-and-reliable")?.free).toBe(true)
        expect(catalog.milestones.find((milestone) => milestone.id === "bf-http-foundation")?.free).toBe(false)
        expect(catalog.concepts.find((concept) => concept.id === "idempotent-retry")).toMatchObject({
            comingSoon: false,
        })
        expect(catalog.concepts.find((concept) => concept.id === "task-spec")).toMatchObject({ comingSoon: true })
        expect(catalog.freeProjects).toBe(2)
    })
})

describe("ProjectReadService provedConcepts", () => {
    it("lists the concepts a learner proved with the first proof time", async () => {
        const { service } = await build({ provedOnly: true })

        await expect(service.provedConcepts(PROJECT_LEARNER)).resolves.toEqual([
            { projectId: PROJECT_ID, conceptId: "unit-testing-behavior", provedAt: "2026-11-05T00:00:00.000Z" },
        ])
    })
})

import { Test } from "@nestjs/testing"
import { fixtureCheckSet } from "@tests/fixtures/builders/check-set.builder"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import {
    evidenceDbRowOf,
    evidenceOf,
    PROJECT_ID,
    PROJECT_LEARNER,
    PROJECT_NOW,
    probeRunRowOf,
    projectRowOf,
} from "@tests/fixtures/builders/project.builder"
import { EssentialsExperienceService, EXPERIENCE_PRODUCER, type ExperienceProducer } from "@modules/domain/career"
import { CareerNotificationRequestedEvent } from "@modules/events/career"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { ProjectEvidenceEntity } from "./persistence/entities/project-evidence.entity"
import { ProjectProbeRunEntity } from "./persistence/entities/project-probe-run.entity"
import type { ConceptLessonRef } from "./project.contracts"
import { ProjectCheckSetService } from "./project-check-set.service"
import { PROJECT_ENTITLEMENT, type ProjectEntitlementPort } from "./project-entitlement.port"
import { ProjectEvidenceService } from "./project-evidence.service"
import { PROJECT_LESSONS, type ProjectLessonPort } from "./project-lesson.port"
import { PROJECT_STREAK, type ProjectStreakPort } from "./project-streak.port"

/** Every subject the proved rows of the foundation milestone stand on. */
const ALL_SUBJECTS: ReadonlyArray<string> = [
    "concept:request-response-lifecycle",
    "concept:health-probe-semantics",
    "concept:error-contract",
    "concept:unit-testing-behavior",
    "milestone:bf-http-foundation",
    "deployed",
]

const FOUNDATION = ["request-response-lifecycle", "health-probe-semantics", "error-contract", "unit-testing-behavior"]
const LESSONS = new Map<string, ConceptLessonRef>(
    FOUNDATION.map((id) => [id, { id, version: "v1", title: id, topicId: "topic" }]),
)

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

const toProbeRunEntity = (row: ReturnType<typeof probeRunRowOf>): ProjectProbeRunEntity =>
    Object.assign(new ProjectProbeRunEntity(), {
        projectId: row.project_id,
        runId: row.run_id,
        url: row.url,
        passed: row.passed,
        results: row.results,
        at: row.at,
    })

const provedRows = () => [
    evidenceDbRowOf({ concept_id: "request-response-lifecycle", slot: "test" }),
    evidenceDbRowOf({
        concept_id: "request-response-lifecycle",
        slot: "probe",
        source: "server-probe",
        ref: "invalid-input",
        run_id: "p1",
    }),
    evidenceDbRowOf({ concept_id: "health-probe-semantics", slot: "test", ref: "[health] ok" }),
    evidenceDbRowOf({
        concept_id: "health-probe-semantics",
        slot: "probe",
        source: "server-probe",
        ref: "health",
        run_id: "p1",
    }),
    evidenceDbRowOf({ concept_id: "error-contract", slot: "test", ref: "[error] a" }),
    evidenceDbRowOf({
        concept_id: "error-contract",
        slot: "probe",
        source: "server-probe",
        ref: "error-shape",
        run_id: "p1",
    }),
    evidenceDbRowOf({ concept_id: "unit-testing-behavior", slot: "test", ref: "[unit] a" }),
    evidenceDbRowOf({
        concept_id: "unit-testing-behavior",
        slot: "code-read",
        source: "ai",
        ref: "src/a.go",
        run_id: "r1",
    }),
]

interface World {
    readonly evidence?: ReadonlyArray<ReturnType<typeof evidenceDbRowOf>>
    readonly probeRuns?: ReadonlyArray<ReturnType<typeof probeRunRowOf>>
    readonly claimed?: ReadonlyArray<string> | "all"
    readonly duplicateCiRun?: boolean
    readonly lessonsReady?: boolean
}

const build = async (world: World = {}) => {
    const evidenceEntities = (world.evidence ?? []).map((row) => toEvidenceEntity(row))
    const probeRunEntities = (world.probeRuns ?? []).map((row) => toProbeRunEntity(row))
    const claimedList = world.claimed === "all" ? ALL_SUBJECTS : (world.claimed ?? [])
    const em = mockEntityManager({
        find: [ProjectEvidenceEntity, []],
        save: [ProjectEvidenceEntity, []],
    })
    const builders = queueQueryBuilders(em, [
        {
            getMany: evidenceEntities,
            execute: { raw: world.duplicateCiRun === true ? [] : [{ evidence_id: "e", run_id: "run-1" }] },
        },
        {
            getMany: probeRunEntities,
            execute: { raw: [{ evidence_id: "e" }] },
        },
        {
            execute: { raw: claimedList.map((subject) => ({ subject })) },
        },
    ])
    const tx = fakeTransaction(em)
    const lessons = mock<ProjectLessonPort>()
    lessons.lessons.mockResolvedValue(LESSONS)
    const experiences = mock<ExperienceProducer>()
    const essentials = mock<EssentialsExperienceService>()
    essentials.isReady.mockResolvedValue(world.lessonsReady ?? true)
    const bus = mock<MessageBus>()
    const streak = mock<ProjectStreakPort>()
    const logger = mock<Logger>()
    const entitlement = mock<ProjectEntitlementPort>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(true)
    const checkSet = mock<ProjectCheckSetService>()
    checkSet.current.mockResolvedValue(fixtureCheckSet())
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectEvidenceService,
            { provide: ProjectCheckSetService, useValue: checkSet },
            { provide: CAREER_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(PROJECT_NOW) },
            { provide: LOGGER, useValue: logger },
            { provide: PROJECT_LESSONS, useValue: lessons },
            { provide: EssentialsExperienceService, useValue: essentials },
            { provide: BUS, useValue: bus },
            { provide: PROJECT_STREAK, useValue: streak },
            { provide: EXPERIENCE_PRODUCER, useValue: experiences },
            { provide: PROJECT_ENTITLEMENT, useValue: entitlement },
        ],
    }).compile()
    return {
        service: moduleRef.get(ProjectEvidenceService),
        em,
        tx,
        builders,
        experiences,
        essentials,
        bus,
        streak,
        logger,
        entitlement,
    }
}

describe("ProjectEvidenceService append", () => {
    it("appends each result in the caller's transaction and counts the new ones", async () => {
        const { service, em } = await build()

        const added = await service.append(em, PROJECT_ID, [
            evidenceOf({ detail: { a: 1 } }),
            evidenceOf({ ref: "b", commitSha: null }),
        ])

        expect(added).toBe(2)
        expect(em.find).toHaveBeenCalledWith(
            ProjectEvidenceEntity,
            expect.objectContaining({ where: { projectId: PROJECT_ID } }),
        )
        expect(em.save).toHaveBeenCalledTimes(1)
        const saved: unknown = em.save.mock.calls[0]?.[1]
        expect(saved).toHaveLength(2)
        expect(saved).toEqual(expect.arrayContaining([expect.objectContaining({ ref: "b", commitSha: null })]))
        expect(saved).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    projectId: PROJECT_ID,
                    conceptId: "idempotent-retry",
                    slot: "test",
                    source: "ci",
                    passed: true,
                    ref: "[idempotency] booking twice with the same key",
                    runId: "run-1",
                    commitSha: "abc1234def",
                    detail: { a: 1 },
                    at: new Date("2026-11-08T09:00:00.000Z"),
                }),
            ]),
        )
    })

    it("adds nothing for no result", async () => {
        const { service, em } = await build()

        await expect(service.append(em, PROJECT_ID, [])).resolves.toBe(0)
    })
})

describe("ProjectEvidenceService recordCiRun", () => {
    const RUN = {
        projectId: PROJECT_ID,
        runId: "run-1",
        commit: "abc1234",
        passed: true,
        attestation: "attested" as const,
        results: [evidenceOf()],
    }

    it("records a new run with its attestation and its results in one transaction", async () => {
        const { service, em, tx, builders } = await build()

        await expect(service.recordCiRun(RUN)).resolves.toEqual({ duplicate: false, added: 1 })
        expect(tx.commits).toBe(1)
        expect(tx.committedWrites.map((write) => write.method)).toEqual(["save"])
        expect(em.save).toHaveBeenCalledWith(ProjectEvidenceEntity, [expect.objectContaining({ runId: "run-1" })])
        expect(builders[0]?.callsOf("values")[0]?.[0]).toMatchObject({
            projectId: PROJECT_ID,
            runId: "run-1",
            commitSha: "abc1234",
            passed: true,
            attestation: "attested",
        })
    })

    it("adds nothing for a run id seen before", async () => {
        const { service } = await build({ duplicateCiRun: true })

        await expect(service.recordCiRun(RUN)).resolves.toEqual({ duplicate: true, added: 0 })
    })
})

describe("ProjectEvidenceService settle for a learner without Premium", () => {
    it("claims no proof, makes no experience line and counts no streak action, even when every result is green", async () => {
        const { service, em, essentials, experiences, bus, streak, entitlement } = await build({
            evidence: provedRows(),
            probeRuns: [probeRunRowOf()],
            claimed: "all",
        })
        entitlement.getHasActiveEntitlement.mockResolvedValue(false)

        await service.settle(projectRowOf(), ["ci:run-1"])

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(essentials.record).not.toHaveBeenCalled()
        expect(experiences.produce).not.toHaveBeenCalled()
        expect(bus.publish).not.toHaveBeenCalled()
        expect(streak.recordAction).not.toHaveBeenCalled()
    })
})

describe("ProjectEvidenceService settle", () => {
    it("claims nothing and does nothing for a project with no proof", async () => {
        const { service, em, essentials, streak } = await build()

        await service.settle(projectRowOf(), [])

        expect(em.createQueryBuilder).toHaveBeenCalledTimes(2)
        expect(essentials.record).not.toHaveBeenCalled()
        expect(streak.recordAction).not.toHaveBeenCalled()
    })

    it("acts only on the proofs it claims for the first time", async () => {
        const { service, experiences, essentials } = await build({
            evidence: provedRows(),
            claimed: ["concept:unit-testing-behavior"],
        })

        await service.settle(projectRowOf(), [])

        expect(essentials.record).toHaveBeenCalledTimes(1)
        expect(experiences.produce).not.toHaveBeenCalled()
    })

    it("leaves a concept unclaimed while its lesson cannot be read, so a later settle still makes the item", async () => {
        const { service, builders } = await build({ evidence: provedRows(), lessonsReady: false })

        await service.settle(projectRowOf(), [])

        const claimed = JSON.stringify(builders[2]?.callsOf("values") ?? [])
        expect(claimed).toContain("milestone:")
        expect(claimed).not.toContain("concept:")
    })
})

describe("ProjectEvidenceService settle effects", () => {
    it("hands every newly claimed proof to the rest of the app and counts each run once for the streak", async () => {
        const { service, experiences, essentials, bus, streak } = await build({
            evidence: provedRows(),
            probeRuns: [probeRunRowOf()],
            claimed: "all",
        })

        await service.settle(projectRowOf(), ["ci:run-1", "probe:p1"])

        expect(essentials.record).toHaveBeenCalledTimes(4)
        expect(essentials.record).toHaveBeenCalledWith({
            learnerId: PROJECT_LEARNER,
            lessonId: "request-response-lifecycle",
            project: { projectId: PROJECT_ID, title: "Clinic booking", language: "go" },
        })
        expect(experiences.produce).toHaveBeenCalledTimes(2)
        expect(experiences.produce).toHaveBeenCalledWith(
            expect.objectContaining({ itemType: "projects.milestone", subject: `bf-http-foundation@${PROJECT_ID}` }),
        )
        expect(experiences.produce).toHaveBeenCalledWith(expect.objectContaining({ itemType: "projects.deployed" }))
        const milestoneDedupeKey = `project.milestone-proved:${PROJECT_ID}:bf-http-foundation`
        expect(bus.publish).toHaveBeenCalledWith(
            CareerNotificationRequestedEvent.create(
                {
                    learnerId: PROJECT_LEARNER,
                    kind: "project.milestone-proved",
                    params: { project: "Clinic booking", milestone: "bf-http-foundation" },
                    link: `/projects/${PROJECT_ID}/bf-http-foundation`,
                },
                milestoneDedupeKey,
            ),
            expect.anything(),
            milestoneDedupeKey,
        )
        const deployedDedupeKey = `project.deployed:${PROJECT_ID}`
        expect(bus.publish).toHaveBeenCalledWith(
            CareerNotificationRequestedEvent.create(
                {
                    learnerId: PROJECT_LEARNER,
                    kind: "project.deployed",
                    params: { project: "Clinic booking" },
                    link: `/projects/${PROJECT_ID}`,
                },
                deployedDedupeKey,
            ),
            expect.anything(),
            deployedDedupeKey,
        )
        expect(streak.recordAction).toHaveBeenCalledWith({
            learnerId: PROJECT_LEARNER,
            kind: "project-run",
            ref: "ci:run-1",
        })
        expect(streak.recordAction).toHaveBeenCalledWith({
            learnerId: PROJECT_LEARNER,
            kind: "project-run",
            ref: "probe:p1",
        })
    })
})

describe("ProjectEvidenceService settle (part 2)", () => {
    it("does not count a failed probe run as a deployment, and knows an agent's track", async () => {
        const { service, experiences } = await build({
            evidence: provedRows(),
            probeRuns: [probeRunRowOf({ passed: false })],
            claimed: "all",
        })

        await service.settle(projectRowOf({ kind: "agent", track: "hermes" }), [])

        expect(experiences.produce).not.toHaveBeenCalledWith(expect.objectContaining({ itemType: "projects.deployed" }))
    })

    it("logs a failing side effect and goes on to the next", async () => {
        const { service, essentials, experiences, bus, streak, logger } = await build({
            evidence: provedRows(),
            probeRuns: [probeRunRowOf()],
            claimed: "all",
        })
        essentials.record.mockRejectedValue(new TypeError("boom"))
        experiences.produce.mockRejectedValue("not an error")
        streak.recordAction.mockRejectedValue(new Error("down"))

        await service.settle(projectRowOf(), ["ci:run-1"])

        expect(logger.warn).toHaveBeenCalledWith("project.proof_effect_failed", {
            subject: "concept:request-response-lifecycle",
            error: "TypeError",
        })
        expect(logger.warn).toHaveBeenCalledWith("project.proof_effect_failed", {
            subject: "deployed",
            error: "unknown",
        })
        expect(logger.warn).toHaveBeenCalledWith("project.proof_effect_failed", { subject: "ci:run-1", error: "Error" })
        expect(bus.publish).not.toHaveBeenCalled()
    })
})

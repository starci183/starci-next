import { Test } from "@nestjs/testing"
import { fixtureCheckSet } from "@tests/fixtures/builders/check-set.builder"
import { builder, FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import {
    conceptRowOf,
    PROJECT_ID,
    PROJECT_LEARNER,
    PROJECT_NOW,
    projectRowOf,
} from "@tests/fixtures/builders/project.builder"
import { PROBE_TRANSPORT, type ProbeReply, type ProbeTransport } from "@modules/integrations/probe"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { isRecord } from "@modules/platform/primitives"
import { TIMER, type Timer } from "@modules/platform/retry"
import { ProjectError } from "./errors/project.error"
import { ProjectConceptEntity } from "./persistence/entities/project-concept.entity"
import { ProjectEntity } from "./persistence/entities/project.entity"
import { ProjectProbeRunEntity } from "./persistence/entities/project-probe-run.entity"
import type { EvidenceInput } from "./project.contracts"
import { PROJECT_OPTIONS } from "./project.decorators"
import type { ProjectOptions } from "./project.options"
import { ProjectCheckSetService } from "./project-check-set.service"
import { PROJECT_ENTITLEMENT, type ProjectEntitlementPort } from "./project-entitlement.port"
import { ProjectEvidenceService } from "./project-evidence.service"
import { ProjectProbeService } from "./project-probe.service"
import { ProjectProbeSinkService } from "./project-probe-sink.service"

const RUN_ID = "50000000-0000-4000-8000-000000000009"

const ok = (status: number, body = "{}", headers: Record<string, string> = {}): ProbeReply => ({
    ok: true,
    status,
    headers,
    body,
})

const toProjectEntity = (): ProjectEntity => {
    const row = projectRowOf()
    return Object.assign(new ProjectEntity(), {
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
}

const toConceptEntity = (row: ReturnType<typeof conceptRowOf>): ProjectConceptEntity =>
    Object.assign(new ProjectConceptEntity(), {
        projectId: row.project_id,
        conceptId: row.concept_id,
        location: row.location,
        endpoint: row.endpoint,
        sampleBody: row.sample_body,
    })

interface World {
    readonly premium?: boolean
    readonly recent?: number
    readonly pointers?: ReadonlyArray<ReturnType<typeof conceptRowOf>>
    readonly reply?: (url: string) => ProbeReply
}

const build = async (world: World = {}, options: ProjectOptions = {}) => {
    const em = mockEntityManager({
        findOne: [ProjectEntity, toProjectEntity()],
        count: [ProjectProbeRunEntity, world.recent ?? 0],
        find: [ProjectConceptEntity, (world.pointers ?? []).map((row) => toConceptEntity(row))],
        save: [ProjectProbeRunEntity, Object.assign(new ProjectProbeRunEntity(), { runId: RUN_ID })],
    })
    const tx = fakeTransaction(em)
    const entitlement = mock<ProjectEntitlementPort>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(world.premium ?? true)
    const http = mock<ProbeTransport>()
    const reply = world.reply ?? (() => ok(200))
    http.send.mockImplementation((request) => Promise.resolve(reply(request.url)))
    const evidence = mock<ProjectEvidenceService>()
    const checkSet = mock<ProjectCheckSetService>()
    checkSet.current.mockResolvedValue(fixtureCheckSet())
    const timer = mock<Timer>()
    timer.schedule.mockImplementation((callback: () => void) => {
        callback()
        return () => undefined
    })
    const sink = mock<ProjectProbeSinkService>()
    Object.defineProperty(sink, "available", { value: false })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectProbeService,
            { provide: ProjectCheckSetService, useValue: checkSet },
            { provide: ProjectProbeSinkService, useValue: sink },
            { provide: CAREER_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(PROJECT_NOW) },
            { provide: TIMER, useValue: timer },
            { provide: PROJECT_ENTITLEMENT, useValue: entitlement },
            { provide: PROJECT_OPTIONS, useValue: builder<ProjectOptions>({})(options) },
            { provide: ProjectEvidenceService, useValue: evidence },
            { provide: PROBE_TRANSPORT, useValue: http },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectProbeService), http, evidence }
}

const appended = (evidence: ReturnType<typeof mock<ProjectEvidenceService>>): ReadonlyArray<EvidenceInput> =>
    evidence.append.mock.calls[0]?.[2] ?? []

describe("ProjectProbeService run", () => {
    it("refuses a learner without a subscription before anything is sent", async () => {
        const { service, http } = await build({ premium: false })

        await expect(service.run(PROJECT_LEARNER, PROJECT_ID)).rejects.toMatchObject({
            code: "PROJECT_PREMIUM_REQUIRED",
        })
        expect(http.send).not.toHaveBeenCalled()
    })

    it("runs the data probes of the project's milestones and records evidence only for those that judged", async () => {
        const { service, evidence } = await build({
            pointers: [
                conceptRowOf({ concept_id: "health-probe-semantics", endpoint: "GET /health", sample_body: null }),
            ],
        })

        const run = await service.run(PROJECT_LEARNER, PROJECT_ID)

        const reasons = Object.fromEntries(run.results.map((result) => [result.probeId, result.reason]))
        expect(reasons).toMatchObject({ health: "ok", readiness: "ready", "invalid-input": "needs-endpoint" })
        const rows = appended(evidence)
        expect(rows.map((row) => `${row.conceptId}:${row.ref}`).sort((a, b) => a.localeCompare(b))).toEqual([
            "health-probe-semantics:health",
            "health-probe-semantics:readiness",
        ])
        const question = rows[0]?.detail["question"]
        expect(isRecord(question) && typeof question["vi"] === "string" && typeof question["en"] === "string").toBe(
            true,
        )
        expect(run.passed).toBe(true)
        expect(evidence.settle).toHaveBeenCalledWith(expect.objectContaining({ project_id: PROJECT_ID }), [
            `probe:${RUN_ID}`,
        ])
    })

    it("fails a concept whose app answers wrong, with the probe's reason and text", async () => {
        const { service, evidence } = await build({
            pointers: [conceptRowOf({ concept_id: "rate-limiting", endpoint: "GET /items", sample_body: null })],
        })

        const run = await service.run(PROJECT_LEARNER, PROJECT_ID)

        expect(run.results.find((result) => result.probeId === "burst")).toMatchObject({
            passed: false,
            reason: "no-429",
        })
        const burst = appended(evidence).find((row) => row.ref === "burst")
        expect(burst?.passed).toBe(false)
        expect(burst?.detail["reason"]).toBe("no-429")
        const text = burst?.detail["text"]
        expect(isRecord(text) && typeof text["en"] === "string").toBe(true)
    })

    it("moves no concept when a request gets no response, and skips a sink probe while no sink is declared", async () => {
        const { service, evidence } = await build({
            pointers: [
                conceptRowOf({ concept_id: "health-probe-semantics", endpoint: "GET /health", sample_body: null }),
                conceptRowOf({ concept_id: "transactional-outbox", endpoint: "POST /orders", sample_body: "{}" }),
            ],
            reply: () => ({ ok: false, error: "timeout" }),
        })

        const run = await service.run(PROJECT_LEARNER, PROJECT_ID)

        expect(run.results.find((result) => result.probeId === "health")).toMatchObject({ reason: "timeout" })
        expect(run.results.find((result) => result.probeId === "outbox-delivery")).toMatchObject({
            reason: "needs-sink",
        })
        expect(appended(evidence)).toEqual([])
        expect(run.passed).toBe(false)
    })
})

describe("ProjectProbeService streak and rate", () => {
    it("counts no streak action for a run in which the address answered no probe", async () => {
        const { service, evidence } = await build({ reply: () => ({ ok: false, error: "timeout" }) })

        await service.run(PROJECT_LEARNER, PROJECT_ID)

        expect(evidence.settle).toHaveBeenCalledWith(expect.objectContaining({ project_id: PROJECT_ID }), [])
    })

    it("refuses a project probed too often", async () => {
        const { service } = await build({ recent: 6 })

        await expect(service.run(PROJECT_LEARNER, PROJECT_ID)).rejects.toBeInstanceOf(ProjectError)
    })
})

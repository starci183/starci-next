import { Test } from "@nestjs/testing"
import { fixtureCheckSet } from "@tests/fixtures/builders/check-set.builder"
import { FakeClock, fakeInbox, mock, mockEntityManager } from "@starci/jest-preset"
import { PROJECT_ID, PROJECT_NOW, projectRowOf } from "@tests/fixtures/builders/project.builder"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { INBOX } from "@modules/platform/inbox"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { ProjectEntity } from "./persistence/entities/project.entity"
import { ProjectCheckSetService } from "./project-check-set.service"
import { ciSignatureOf } from "./project-ci.policy"
import { PROJECT_CI_ATTESTATION, type CiAttestationVerifier } from "./project-ci-attestation.port"
import { ProjectCiService } from "./project-ci.service"
import { PROJECT_ENTITLEMENT, type ProjectEntitlementPort } from "./project-entitlement.port"
import { ProjectEvidenceService } from "./project-evidence.service"
import type { CiDelivery } from "./project-params.contracts"

const BODY = {
    runId: "gh-1",
    commit: "ABC1234",
    passed: true,
    results: [
        { concept: "idempotent-retry", slot: "test", ref: "[idempotency] twice", passed: true },
        { concept: "agent-harness-control-loop", slot: "test", ref: "[loop] a", passed: true },
    ],
}

interface BindingStub {
    readonly githubRepository: string | null
    readonly githubRepositoryId: string | null
}

const BOUND: BindingStub = { githubRepository: "starci/shop", githubRepositoryId: null }

const makeProject = (binding: BindingStub | null = BOUND): ProjectEntity => {
    const row = projectRowOf({ ci_secret: "a".repeat(64) })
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
        githubRepository: binding?.githubRepository ?? null,
        githubRepositoryId: binding?.githubRepositoryId ?? null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    })
}

const build = async (binding: BindingStub | null = BOUND, found = true) => {
    const entity = found ? makeProject(binding) : null
    const bindingEntity = binding === null ? null : makeProject(binding)
    const em = mockEntityManager({
        findOne: [
            [ProjectEntity, entity],
            [ProjectEntity, bindingEntity],
        ],
        update: [ProjectEntity, { affected: 1 }],
    })
    const attestation = mock<CiAttestationVerifier>()
    attestation.attest.mockResolvedValue({ kind: "attested", repositoryId: "42" })
    const inbox = fakeInbox()
    const evidence = mock<ProjectEvidenceService>()
    evidence.recordCiRun.mockResolvedValue({ duplicate: false, added: 1 })
    const logger = mock<Logger>()
    const entitlement = mock<ProjectEntitlementPort>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(true)
    const checkSet = mock<ProjectCheckSetService>()
    checkSet.current.mockResolvedValue(fixtureCheckSet())
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectCiService,
            { provide: ProjectCheckSetService, useValue: checkSet },
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(PROJECT_NOW) },
            { provide: LOGGER, useValue: logger },
            { provide: INBOX, useValue: inbox },
            { provide: PROJECT_ENTITLEMENT, useValue: entitlement },
            { provide: ProjectEvidenceService, useValue: evidence },
            { provide: PROJECT_CI_ATTESTATION, useValue: attestation },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectCiService), evidence, logger, em, attestation, inbox, entitlement }
}

const deliveryOf = (oidcToken?: string, body: unknown = BODY): CiDelivery => {
    const rawBody = Buffer.from(JSON.stringify(body))
    const timestamp = String(PROJECT_NOW.getTime())
    return {
        rawBody,
        project: PROJECT_ID,
        timestamp,
        signature: ciSignatureOf("a".repeat(64), timestamp, rawBody),
        oidcToken,
    }
}

const record = (service: ProjectCiService, oidcToken?: string) => service.recordRun(deliveryOf(oidcToken))

describe("ProjectCiService subscription-only", () => {
    it("refuses a CI delivery for the project of a learner without Premium, records nothing and gives the claim back", async () => {
        const { service, evidence, attestation, inbox, entitlement } = await build()
        entitlement.getHasActiveEntitlement.mockResolvedValue(false)

        await expect(record(service, "oidc-token")).rejects.toMatchObject({ code: "PROJECT_PREMIUM_REQUIRED" })

        expect(attestation.attest).not.toHaveBeenCalled()
        expect(evidence.recordCiRun).not.toHaveBeenCalled()
        expect(inbox.released).toEqual([{ source: "project-ci", eventId: "gh-1" }])
    })
})

describe("ProjectCiService recordRun", () => {
    it("claims the run id first, records the unattested run's results as signed-only practice and settles it", async () => {
        const { service, evidence, attestation, inbox } = await build()

        await expect(record(service)).resolves.toEqual({ duplicate: false, added: 1 })

        expect(inbox.claims).toEqual([{ source: "project-ci", eventId: "gh-1" }])
        expect(evidence.recordCiRun).toHaveBeenCalledWith({
            projectId: PROJECT_ID,
            runId: "gh-1",
            commit: "abc1234",
            passed: true,
            attestation: "signed-only",
            results: [
                {
                    conceptId: "idempotent-retry",
                    slot: "test",
                    source: "ci-signed",
                    passed: true,
                    ref: "[idempotency] twice",
                    runId: "gh-1",
                    commitSha: "abc1234",
                    detail: {},
                    at: PROJECT_NOW,
                },
            ],
        })
        expect(evidence.settle).toHaveBeenCalledWith(expect.objectContaining({ project_id: PROJECT_ID }), [
            `ci:${PROJECT_ID}:gh-1`,
        ])
        expect(attestation.attest).not.toHaveBeenCalled()
    })

    it("refuses a body that is not the result document before claiming anything", async () => {
        const { service, inbox } = await build()

        await expect(service.recordRun({ ...deliveryOf(), rawBody: Buffer.from("not json") })).rejects.toMatchObject({
            code: "PROJECT_CI_PAYLOAD_INVALID",
        })
        expect(inbox.claims).toEqual([])
    })

    it("gives the claim back and refuses a delivery that names no project", async () => {
        const { service, inbox } = await build(BOUND, false)

        await expect(record(service)).rejects.toMatchObject({ code: "PROJECT_CI_SIGNATURE_INVALID" })
        expect(inbox.released).toEqual([{ source: "project-ci", eventId: "gh-1" }])
    })

    it("returns on a run id the inbox already holds, before attesting or recording anything", async () => {
        const { service, evidence, attestation, inbox } = await build()
        inbox.seen("project-ci", "gh-1")

        await expect(record(service, "token")).resolves.toBeUndefined()
        expect(attestation.attest).not.toHaveBeenCalled()
        expect(evidence.recordCiRun).not.toHaveBeenCalled()
        expect(evidence.settle).not.toHaveBeenCalled()
    })

    it("answers a run id the evidence already holds as a duplicate without settling", async () => {
        const { service, evidence } = await build()
        evidence.recordCiRun.mockResolvedValue({ duplicate: true, added: 0 })

        await expect(record(service)).resolves.toEqual({ duplicate: true, added: 0 })
        expect(evidence.settle).not.toHaveBeenCalled()
    })

    it("gives the claim back when recording fails, so the Action's retry records the run", async () => {
        const { service, evidence, inbox } = await build()
        evidence.recordCiRun.mockRejectedValue(new Error("database down"))

        await expect(record(service)).rejects.toThrow("database down")
        expect(inbox.released).toEqual([{ source: "project-ci", eventId: "gh-1" }])
    })
})

describe("ProjectCiService recordRun attestation", () => {
    it("records a run GitHub vouches for as attested proof and keeps the repository id it named first", async () => {
        const { service, evidence, attestation, em } = await build()

        await record(service, "oidc.jwt")

        expect(attestation.attest).toHaveBeenCalledWith({
            token: "oidc.jwt",
            repository: "starci/shop",
            repositoryId: null,
            commit: "abc1234",
            runId: "gh-1",
        })
        expect(em.update).toHaveBeenCalledWith(
            ProjectEntity,
            expect.objectContaining({ projectId: PROJECT_ID }),
            { githubRepositoryId: "42" },
        )
        expect(evidence.recordCiRun).toHaveBeenCalledWith(
            expect.objectContaining({
                attestation: "attested",
                results: [expect.objectContaining({ source: "ci" })],
            }),
        )
    })

    it("asks GitHub with the id already recorded and records it no second time", async () => {
        const { service, attestation, em } = await build({ ...BOUND, githubRepositoryId: "42" })

        await record(service, "oidc.jwt")

        expect(attestation.attest).toHaveBeenCalledWith(expect.objectContaining({ repositoryId: "42" }))
        expect(em.update).not.toHaveBeenCalled()
    })

    it.each([
        ["an empty token", "", BOUND],
        ["a project with no binding row", "oidc.jwt", null],
        ["a project with no bound repository", "oidc.jwt", { ...BOUND, githubRepository: null }],
    ])("keeps %s signed-only without asking GitHub", async (_name, token, binding) => {
        const { service, evidence, attestation } = await build(binding)

        await record(service, token)

        expect(attestation.attest).not.toHaveBeenCalled()
        expect(evidence.recordCiRun).toHaveBeenCalledWith(expect.objectContaining({ attestation: "signed-only" }))
    })

    it("keeps a run GitHub does not vouch for signed-only practice and logs why", async () => {
        const { service, evidence, attestation, logger, em } = await build()
        attestation.attest.mockResolvedValue({ kind: "signed-only", reason: "commit" })

        await record(service, "oidc.jwt")

        expect(logger.info).toHaveBeenCalledWith("project.ci_unattested", { reason: "commit" })
        expect(em.update).not.toHaveBeenCalled()
        expect(evidence.recordCiRun).toHaveBeenCalledWith(
            expect.objectContaining({
                attestation: "signed-only",
                results: [expect.objectContaining({ source: "ci-signed" })],
            }),
        )
    })
})

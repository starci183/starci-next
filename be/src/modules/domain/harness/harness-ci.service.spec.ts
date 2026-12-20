import { Test } from "@nestjs/testing"
import { FakeClock, fakeInbox, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { INBOX } from "@modules/platform/inbox"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { HarnessErrorCode } from "./errors/harness.error"
import type { HarnessProofRow } from "./harness.contracts"
import type { StoredBuild } from "./harness-progress.policy"
import {
    HARNESS_CI_ATTESTATION,
    type HarnessCiAttestationVerifier,
} from "./harness-ci-attestation.port"
import { HarnessCiService } from "./harness-ci.service"
import {
    HARNESS_EXPERIENCE_PRODUCER,
    type HarnessExperienceProducer,
} from "./harness-experience.port"
import { HarnessReadService } from "./harness-read.service"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"

const NOW = new Date("2026-11-17T03:00:00.000Z")
const LEARNER = "20000000-0000-4000-8000-000000000002"
const BINDING = "30000000-0000-4000-8000-000000000003"

const BUILD: StoredBuild = {
    id: "agent-cli",
    order: 1,
    title: { vi: "Agent dong lenh", en: "Agent CLI" },
    summary: { vi: "", en: "" },
    keys: [],
    runtime: { dir: "source", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    stages: [
        {
            id: "s1",
            order: 1,
            title: { vi: "Mot", en: "One" },
            summary: { vi: "", en: "" },
            e2e: ["a", "b"],
            steps: [],
        },
    ],
    packPaths: [],
}

const makeBinding = (repositoryId: string | null = null): HarnessBuildBindingEntity =>
    Object.assign(new HarnessBuildBindingEntity(), {
        id: "10000000-0000-4000-8000-000000000001",
        buildId: "agent-cli",
        learnerId: LEARNER,
        bindingId: BINDING,
        repository: "learner/agent",
        repositoryId,
        boundAt: NOW,
    })

const PROOFS: ReadonlyArray<HarnessProofRow> = ["a", "b"].map((e2eId) => ({
    buildId: "agent-cli",
    stageId: "s1",
    e2eId,
    passed: true,
    runId: "777-1",
    commit: "abc1234",
    at: NOW.toISOString(),
}))

const bodyOf = (harness: ReadonlyArray<unknown>): Buffer =>
    Buffer.from(JSON.stringify({ runId: "777-1", commit: "ABC1234", passed: true, results: [], harness }))

const BOTH = [
    { build: "agent-cli", stage: "s1", e2e: "a", passed: true },
    { build: "agent-cli", stage: "s1", e2e: "b", passed: true },
]

interface HarnessCiSpecOptions {
    readonly binding?: HarnessBuildBindingEntity | null
    readonly attested?: boolean
    readonly proofs?: ReadonlyArray<HarnessProofRow>
}

const build = async (options: HarnessCiSpecOptions = {}) => {
    const binding = options.binding === undefined ? makeBinding() : options.binding
    const em = mockEntityManager({
        findOne: [HarnessBuildBindingEntity, binding],
        update: [HarnessBuildBindingEntity, { affected: 1 }],
    })
    const builders = queueQueryBuilders(em, [
        { execute: { raw: [{ e2e_id: "a" }] } },
        { execute: { raw: [{ e2e_id: "b" }] } },
    ])
    const attestation = mock<HarnessCiAttestationVerifier>()
    attestation.attest.mockResolvedValue(
        options.attested === false
            ? { kind: "unattested", reason: "token" }
            : { kind: "attested", repositoryId: "42" },
    )
    const reads = mock<HarnessReadService>()
    reads.storedBuilds.mockResolvedValue([BUILD])
    reads.proofs.mockResolvedValue(options.proofs ?? PROOFS)
    const experiences = mock<HarnessExperienceProducer>()
    const inbox = fakeInbox()
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessCiService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LOGGER, useValue: mock<Logger>() },
            { provide: INBOX, useValue: inbox },
            { provide: HARNESS_CI_ATTESTATION, useValue: attestation },
            { provide: HARNESS_EXPERIENCE_PRODUCER, useValue: experiences },
            { provide: HarnessReadService, useValue: reads },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessCiService), em, builders, attestation, experiences, inbox }
}

const deliver = (service: HarnessCiService, harness: ReadonlyArray<unknown> = BOTH, token: string | null = "gh.jwt") =>
    service.recordRun({ binding: BINDING, rawBody: bodyOf(harness), oidcToken: token ?? undefined })

describe("HarnessCiService recordRun attested proof", () => {
    it("records the e2e results of an attested run of the bound repository as proof and hands the proved build to the experience engine", async () => {
        const { service, em, builders, attestation, experiences } = await build()

        await expect(deliver(service)).resolves.toEqual({ recorded: 2 })

        expect(attestation.attest).toHaveBeenCalledWith({
            token: "gh.jwt",
            repository: "learner/agent",
            repositoryId: null,
            commit: "abc1234",
            runId: "777-1",
        })
        expect(builders[0]?.callsOf("values")[0]?.[0]).toMatchObject({
            learnerId: LEARNER,
            buildId: "agent-cli",
            stageId: "s1",
            e2eId: "a",
            runId: "777-1",
            passed: true,
            commitSha: "abc1234",
            bindingId: BINDING,
            recordedAt: NOW,
        })
        expect(em.update).toHaveBeenCalledWith(
            HarnessBuildBindingEntity,
            expect.objectContaining({ bindingId: BINDING }),
            { repositoryId: "42" },
        )
        expect(experiences.produce).toHaveBeenCalledWith(
            expect.objectContaining({
                itemType: "harness.build-proved",
                subject: "agent-cli",
                projectId: null,
                learnerId: LEARNER,
            }),
        )
    })

    it("needs no Project and no Premium: nothing of the project or entitlement capability is injected", async () => {
        const { service, experiences } = await build()

        await expect(deliver(service)).resolves.toEqual({ recorded: 2 })

        expect(experiences.produce).toHaveBeenCalledTimes(1)
    })

    it("keeps the repository id it already knew and does not write it again", async () => {
        const { service, em } = await build({ binding: makeBinding("42") })

        await deliver(service)

        expect(em.update).not.toHaveBeenCalled()
    })
})

describe("HarnessCiService recordRun refusals and filtering", () => {
    it("refuses a run GitHub did not vouch for, or one with no token, and records nothing so the Action fails", async () => {
        const unattested = await build({ attested: false })
        const bare = await build()

        await expect(deliver(unattested.service)).rejects.toMatchObject({ code: HarnessErrorCode.CiNotAttested })
        await expect(deliver(bare.service, BOTH, null)).rejects.toMatchObject({
            code: HarnessErrorCode.CiNotAttested,
        })

        expect(unattested.em.createQueryBuilder).not.toHaveBeenCalled()
        expect(bare.attestation.attest).not.toHaveBeenCalled()
    })

    it("gives the claim back when a run is refused, so the retry of the Action is attested again", async () => {
        const { service, attestation } = await build({ attested: false })

        await expect(deliver(service)).rejects.toBeDefined()
        await expect(deliver(service)).rejects.toBeDefined()

        expect(attestation.attest).toHaveBeenCalledTimes(2)
    })

    it("claims the run first: a repeat of the same run id records and attests nothing", async () => {
        const { service, attestation, inbox } = await build()

        await deliver(service)
        await expect(deliver(service)).resolves.toEqual({ recorded: 0 })

        expect(inbox.claims).toHaveLength(2)
        expect(attestation.attest).toHaveBeenCalledTimes(1)
    })

    it("refuses an unknown binding and a document that is not the result document, holding no claim afterwards", async () => {
        const unknown = await build({ binding: null })
        const { service, inbox } = await build()

        await expect(deliver(unknown.service)).rejects.toMatchObject({ code: HarnessErrorCode.CiBindingUnknown })
        await expect(
            service.recordRun({ binding: "not-a-uuid", rawBody: bodyOf(BOTH), oidcToken: "t" }),
        ).rejects.toMatchObject({
            code: HarnessErrorCode.CiBindingUnknown,
        })
        await expect(
            service.recordRun({ binding: BINDING, rawBody: Buffer.from("not json"), oidcToken: "t" }),
        ).rejects.toMatchObject({ code: HarnessErrorCode.CiPayloadInvalid })
        await expect(deliver(service, [])).rejects.toMatchObject({ code: HarnessErrorCode.CiPayloadInvalid })
        expect(unknown.inbox.claimed).toEqual([])
        expect(unknown.inbox.released).toEqual([{ source: "harness-ci", eventId: "777-1" }])
        expect(inbox.claimed).toEqual([])
        expect(inbox.released).toEqual([{ source: "harness-ci", eventId: "777-1" }])
    })

    it("ignores another build, an unknown stage or e2e id, and makes no CV item while an e2e has no attested result", async () => {
        const { service, em, experiences } = await build({ proofs: PROOFS.slice(0, 1) })

        await expect(
            deliver(service, [
                { build: "other", stage: "s1", e2e: "a", passed: true },
                { build: "agent-cli", stage: "ghost", e2e: "a", passed: true },
                { build: "agent-cli", stage: "s1", e2e: "ghost", passed: true },
                { build: "agent-cli", stage: "s1", e2e: "a", passed: true },
            ]),
        ).resolves.toEqual({ recorded: 1 })

        expect(em.createQueryBuilder).toHaveBeenCalledTimes(1)
        expect(experiences.produce).not.toHaveBeenCalled()
    })
})

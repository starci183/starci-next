import { Test } from "@nestjs/testing"
import { mock, mockEntityManager } from "@starci/jest-preset"
import type { GithubRunVerdict } from "@modules/integrations/github-oidc"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { HarnessErrorCode } from "./errors/harness.error"
import { HARNESS_CI_ATTESTATION, type HarnessCiAttestationVerifier } from "./harness-ci-attestation.port"
import { HarnessCiService } from "./harness-ci.service"
import { HarnessProofRecordService } from "./harness-proof-record.service"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"

const NOW = new Date("2026-11-17T03:00:00.000Z")
const LEARNER = "20000000-0000-4000-8000-000000000002"
const BINDING = "30000000-0000-4000-8000-000000000003"
const SECOND_BINDING = "30000000-0000-4000-8000-000000000004"
const ATTESTED: GithubRunVerdict = { kind: "attested", repositoryId: "42" }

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

const bodyOf = (harness: ReadonlyArray<unknown>): Buffer =>
    Buffer.from(JSON.stringify({ runId: "777-1", commit: "ABC1234", passed: true, results: [], harness }))

const BOTH = [
    { build: "agent-cli", stage: "s1", e2e: "a", passed: true },
    { build: "agent-cli", stage: "s1", e2e: "b", passed: true },
]

const build = async (
    attestation: GithubRunVerdict = ATTESTED,
    binding: HarnessBuildBindingEntity | null = makeBinding(),
) => {
    const em = mockEntityManager()
    em.findOne.mockResolvedValue(binding)
    const verifier = mock<HarnessCiAttestationVerifier>()
    verifier.attest.mockResolvedValue(attestation)
    const records = mock<HarnessProofRecordService>()
    records.record.mockResolvedValue(2)
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessCiService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: LOGGER, useValue: mock<Logger>() },
            { provide: HARNESS_CI_ATTESTATION, useValue: verifier },
            { provide: HarnessProofRecordService, useValue: records },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessCiService), em, verifier, records }
}

const deliver = (service: HarnessCiService, harness: ReadonlyArray<unknown> = BOTH, token: string | null = "gh.jwt") =>
    service.recordRun({ binding: BINDING, rawBody: bodyOf(harness), oidcToken: token ?? undefined })

describe("HarnessCiService recordRun attested proof", () => {
    it("asks GitHub about the bound repository, the commit and the run, then stores the run it vouches for", async () => {
        const { service, verifier, records } = await build()

        await expect(deliver(service)).resolves.toEqual({ recorded: 2 })

        expect(verifier.attest).toHaveBeenCalledWith({
            token: "gh.jwt",
            repository: "learner/agent",
            repositoryId: null,
            commit: "abc1234",
            runId: "777-1",
        })
        expect(records.record).toHaveBeenCalledWith({
            binding: makeBinding(),
            repositoryId: "42",
            document: { runId: "777-1", commit: "abc1234", results: BOTH },
        })
    })

    it("stores one run that reports two bound builds for both bindings", async () => {
        const { service, em, records } = await build()
        await deliver(service)
        em.findOne.mockResolvedValue(Object.assign(makeBinding(), { bindingId: SECOND_BINDING }))

        await expect(
            service.recordRun({ binding: SECOND_BINDING, rawBody: bodyOf(BOTH), oidcToken: "gh.jwt" }),
        ).resolves.toEqual({ recorded: 2 })

        expect(records.record.mock.calls.map((call) => call[0].binding.bindingId)).toEqual([BINDING, SECOND_BINDING])
    })
})

describe("HarnessCiService recordRun refusals", () => {
    it("refuses a run GitHub did not vouch for, or one with no token, and stores nothing so the Action fails", async () => {
        const refused = await build({ kind: "refused", reason: "token" })
        const bare = await build()

        await expect(deliver(refused.service)).rejects.toMatchObject({ code: HarnessErrorCode.CiNotAttested })
        await expect(deliver(bare.service, BOTH, null)).rejects.toMatchObject({ code: HarnessErrorCode.CiNotAttested })

        expect(refused.records.record).not.toHaveBeenCalled()
        expect(bare.verifier.attest).not.toHaveBeenCalled()
        expect(bare.records.record).not.toHaveBeenCalled()
    })

    it("answers another refusal when GitHub could not be asked, and still stores nothing", async () => {
        const { service, records } = await build({ kind: "refused", reason: "unavailable" })

        await expect(deliver(service)).rejects.toMatchObject({ code: HarnessErrorCode.CiAttestationUnavailable })

        expect(records.record).not.toHaveBeenCalled()
    })

    it("still stores the genuine delivery of a run after a refused sender named the same run", async () => {
        const { service, verifier } = await build()
        verifier.attest.mockResolvedValueOnce({ kind: "refused", reason: "token" })

        await expect(deliver(service)).rejects.toMatchObject({ code: HarnessErrorCode.CiNotAttested })
        await expect(deliver(service)).resolves.toEqual({ recorded: 2 })
    })

    it("refuses when the build was bound to another repository while GitHub was asked", async () => {
        const { service, records } = await build()
        records.record.mockResolvedValue(null)

        await expect(deliver(service)).rejects.toMatchObject({ code: HarnessErrorCode.CiNotAttested })
    })

    it("refuses an unknown binding and a document that is not the result document", async () => {
        const unknown = await build(ATTESTED, null)
        const { service, records } = await build()

        await expect(deliver(unknown.service)).rejects.toMatchObject({ code: HarnessErrorCode.CiBindingUnknown })
        await expect(
            service.recordRun({ binding: "not-a-uuid", rawBody: bodyOf(BOTH), oidcToken: "t" }),
        ).rejects.toMatchObject({ code: HarnessErrorCode.CiBindingUnknown })
        await expect(
            service.recordRun({ binding: BINDING, rawBody: Buffer.from("not json"), oidcToken: "t" }),
        ).rejects.toMatchObject({ code: HarnessErrorCode.CiPayloadInvalid })
        await expect(deliver(service, [])).rejects.toMatchObject({ code: HarnessErrorCode.CiPayloadInvalid })
        expect(records.record).not.toHaveBeenCalled()
    })
})

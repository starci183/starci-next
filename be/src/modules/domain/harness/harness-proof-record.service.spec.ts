import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import type { HarnessCiResult } from "./harness-ci.policy"
import type { StoredBuild } from "./harness-progress.policy"
import { HarnessProofRecordService } from "./harness-proof-record.service"
import { HarnessProvedAnnouncementService } from "./harness-proved-announcement.service"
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

const bindingOf = (repositoryId: string | null = null, repository = "learner/agent"): HarnessBuildBindingEntity =>
    Object.assign(new HarnessBuildBindingEntity(), {
        buildId: "agent-cli",
        learnerId: LEARNER,
        bindingId: BINDING,
        repository,
        repositoryId,
    })

const passOf = (e2e: string, overrides: Partial<HarnessCiResult> = {}): HarnessCiResult => ({
    build: "agent-cli",
    stage: "s1",
    e2e,
    passed: true,
    ...overrides,
})

const runOf = (results: ReadonlyArray<HarnessCiResult> = [passOf("a"), passOf("b")]) => ({
    binding: bindingOf(),
    repositoryId: "42",
    document: { runId: "777-1", commit: "abc1234", results },
})

/** The service over the binding as the database holds it now, where each insert answers its rows. */
const build = async (
    held: HarnessBuildBindingEntity | null = bindingOf(),
    raws: ReadonlyArray<ReadonlyArray<unknown>> = [[{ e2e_id: "a" }], [{ e2e_id: "b" }]],
) => {
    const em = mockEntityManager({ update: [HarnessBuildBindingEntity, { affected: 1 }] })
    em.findOne.mockResolvedValue(held)
    const transaction = fakeTransaction(em)
    const builders = queueQueryBuilders(
        em,
        raws.map((raw) => ({ execute: { raw } })),
    )
    const reads = mock<HarnessReadService>()
    reads.storedBuilds.mockResolvedValue([BUILD])
    const announcements = mock<HarnessProvedAnnouncementService>()
    announcements.announce.mockResolvedValue(true)
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessProofRecordService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LOGGER, useValue: mock<Logger>() },
            { provide: HarnessReadService, useValue: reads },
            { provide: HarnessProvedAnnouncementService, useValue: announcements },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessProofRecordService), em, transaction, builders, announcements }
}

describe("HarnessProofRecordService record", () => {
    it("stores the results of the bound build and tells of the build in the same transaction", async () => {
        const { service, em, transaction, builders, announcements } = await build()

        await expect(service.record(runOf())).resolves.toBe(2)

        expect(builders[0]?.callsOf("values")[0]?.[0]).toEqual({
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
            { bindingId: BINDING },
            { repositoryId: "42" },
        )
        expect(announcements.announce).toHaveBeenCalledWith(expect.anything(), LEARNER, BUILD)
        expect(transaction.commits).toBe(1)
    })

    it("records a repeat of a run as nothing and tells nothing again", async () => {
        const { service, announcements } = await build(bindingOf("42"), [[], []])

        await expect(service.record(runOf())).resolves.toBe(0)

        expect(announcements.announce).not.toHaveBeenCalled()
    })

    it("leaves out another build, an unknown stage and an unknown e2e", async () => {
        const { service, em } = await build(bindingOf(), [[{ e2e_id: "a" }]])
        const results = [passOf("a", { build: "other" }), passOf("a", { stage: "ghost" }), passOf("ghost"), passOf("a")]

        await expect(service.record(runOf(results))).resolves.toBe(1)

        expect(em.createQueryBuilder).toHaveBeenCalledTimes(1)
    })

    it("stores nothing when the news of the build cannot be written", async () => {
        const { service, transaction, announcements } = await build()
        announcements.announce.mockRejectedValue(new Error("down"))

        await expect(service.record(runOf())).rejects.toThrow("down")

        expect(transaction.outcomes).toEqual(["rollback"])
    })
})

describe("HarnessProofRecordService binding", () => {
    it("keeps the repository id it already knew and does not write it again", async () => {
        const { service, em } = await build(bindingOf("42"))

        await expect(service.record(runOf())).resolves.toBe(2)

        expect(em.update).not.toHaveBeenCalled()
    })

    it.each([
        ["is gone", null],
        ["names another repository", bindingOf(null, "learner/other")],
        ["was fixed to another repository id", bindingOf("43")],
    ])("stores nothing when the binding %s since GitHub was asked", async (_name, held) => {
        const { service, em } = await build(held)

        await expect(service.record(runOf())).resolves.toBeNull()

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(em.update).not.toHaveBeenCalled()
    })
})

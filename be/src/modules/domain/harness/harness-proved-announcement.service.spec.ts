import { Test } from "@nestjs/testing"
import { fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import type { HarnessProofRow } from "./harness.contracts"
import type { StoredBuild } from "./harness-progress.policy"
import { HarnessProvedAnnouncementService } from "./harness-proved-announcement.service"
import { HarnessReadService } from "./harness-read.service"

const LEARNER = "20000000-0000-4000-8000-000000000002"
const OTHER = "20000000-0000-4000-8000-000000000003"

const BUILD: StoredBuild = {
    id: "agent-cli",
    order: 1,
    title: { vi: "Agent dong lenh", en: "Agent CLI" },
    summary: { vi: "", en: "" },
    keys: [],
    runtime: { dir: "source", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    stages: [
        { id: "s1", order: 1, title: { vi: "Mot", en: "One" }, summary: { vi: "", en: "" }, e2e: ["a"], steps: [] },
    ],
    packPaths: [],
}

const proofOf = (passed: boolean): HarnessProofRow => ({
    buildId: "agent-cli",
    stageId: "s1",
    e2eId: "a",
    passed,
    runId: "777-1",
    commit: "abc1234",
    at: "2026-11-17T03:00:00.000Z",
})

const build = async () => {
    const em = mockEntityManager()
    const transaction = fakeTransaction(em)
    const reads = mock<HarnessReadService>()
    reads.storedBuilds.mockResolvedValue([BUILD])
    reads.proofs.mockImplementation((learnerId: string) => Promise.resolve([proofOf(learnerId === LEARNER)]))
    const bus = mock<MessageBus>({ publish: jest.fn().mockResolvedValue(undefined) })
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessProvedAnnouncementService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: HarnessReadService, useValue: reads },
            { provide: BUS, useValue: bus },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessProvedAnnouncementService), em, transaction, reads, bus, logger }
}

describe("HarnessProvedAnnouncementService announce", () => {
    it("tells career of a proved build in the transaction it is given, reading the proof through it", async () => {
        const { service, em, reads, bus } = await build()

        await em.transaction(async (manager) => {
            await expect(service.announce(manager, LEARNER, BUILD)).resolves.toBe(true)
            expect(reads.proofs).toHaveBeenCalledWith(LEARNER, manager)
            const [event, tx, key] = bus.publish.mock.calls[0] ?? []
            expect(event?.topic).toBe("learning.harness-build-proved")
            expect(event?.payload).toMatchObject({ learnerId: LEARNER, buildId: "agent-cli", runs: [{ ref: "777-1" }] })
            expect(tx).toBe(manager)
            expect(key).toBe(`harness-build-proved:${LEARNER}:agent-cli:777-1`)
        })
    })

    it("tells nothing of a build whose newest attested result failed", async () => {
        const { service, em, bus } = await build()

        await em.transaction(async (manager) => {
            await expect(service.announce(manager, OTHER, BUILD)).resolves.toBe(false)
        })

        expect(bus.publish).not.toHaveBeenCalled()
    })
})

describe("HarnessProvedAnnouncementService announceStored", () => {
    it("tells every proof already stored, one transaction per learner", async () => {
        const { service, em, transaction, bus, logger } = await build()
        queueQueryBuilders(em, [{ getRawMany: [{ learnerId: LEARNER }, { learnerId: OTHER }] }])

        await expect(service.announceStored()).resolves.toEqual({ learners: 2, proved: 1 })

        expect(transaction.commits).toBe(2)
        expect(logger.info).toHaveBeenCalledWith("harness.proved-announced", { learners: 2, proved: 1 })
        expect(bus.publish).toHaveBeenCalledTimes(1)
    })
})

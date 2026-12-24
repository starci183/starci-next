import { Test } from "@nestjs/testing"
import { builder, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import type { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RelayRunAnnouncementService } from "./relay-run-announcement.service"

/** A stored result of a lesson scenario that failed; override the fields that matter to the case. */
const relayEventRow: (overrides?: Partial<RelayEventEntity>) => RelayEventEntity = builder<RelayEventEntity>({
    id: "60000000-0000-4000-8000-000000000006",
    deviceId: "50000000-0000-4000-8000-000000000005",
    eventId: "11111111-1111-4111-8111-111111111111",
    learnerId: "20000000-0000-4000-8000-000000000002",
    kind: "check.result",
    taskId: "lesson:idem",
    runId: "run-1",
    checkId: "retry",
    conceptId: null,
    slot: null,
    ref: null,
    passed: false,
    exitCode: 1,
    durationMs: null,
    commitSha: null,
    body: null,
    detail: null,
    createdAt: new Date("2026-11-17T00:00:00.000Z"),
})

/** A stored result of a doctor probe that failed, with the reason the CLI gave. */
const relayDoctorRow = (overrides: Partial<RelayEventEntity> = {}): RelayEventEntity =>
    relayEventRow({
        taskId: "harness:doctor",
        slot: "harness-doctor",
        checkId: "hooks",
        ref: "claude",
        detail: { status: "failed", reason: "no-hook" },
        ...overrides,
    })

const build = async () => {
    const em = mockEntityManager()
    const transaction = fakeTransaction(em)
    const bus = mock<MessageBus>({ publish: jest.fn().mockResolvedValue(undefined) })
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            RelayRunAnnouncementService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: BUS, useValue: bus },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(RelayRunAnnouncementService), em, transaction, bus, logger }
}

describe("RelayRunAnnouncementService announce", () => {
    it("tells learning of a failed lesson scenario in the transaction it is given", async () => {
        const { service, em, bus } = await build()

        await expect(service.announce(em, relayEventRow())).resolves.toBe(true)

        const [event, manager] = bus.publish.mock.calls[0] ?? []
        expect(event?.topic).toBe("career.lesson-run-recorded")
        expect(event?.payload).toEqual({
            learnerId: "20000000-0000-4000-8000-000000000002",
            lessonId: "idem",
            scenarioId: "retry",
            slot: null,
            passed: false,
            at: "2026-11-17T00:00:00.000Z",
        })
        expect(manager).toBe(em)
    })

    it("tells learning of a harness result with why it did not pass", async () => {
        const { service, em, bus } = await build()

        await service.announce(em, relayDoctorRow())

        const [event] = bus.publish.mock.calls[0] ?? []
        expect(event?.topic).toBe("career.harness-result-recorded")
        expect(event?.payload).toMatchObject({
            slot: "harness-doctor",
            taskId: "harness:doctor",
            checkId: "hooks",
            ref: "claude",
            passed: false,
            why: "no-hook",
            detail: { status: "failed", reason: "no-hook" },
        })
    })

    it.each([
        ["a log", { kind: "log" }],
        ["a started check", { kind: "check.started" }],
        ["a result of no check", { checkId: null }],
        ["a project run", { taskId: "proj-1", slot: "test" }],
        ["a lab run", { taskId: "course:c1/l1" }],
        ["a harness event of an unknown slot", { taskId: "harness:doctor", slot: "test" }],
    ])("tells nothing of %s", async (_name, overrides) => {
        const { service, em, bus } = await build()

        await expect(service.announce(em, relayEventRow(overrides))).resolves.toBe(false)

        expect(bus.publish).not.toHaveBeenCalled()
    })
})

describe("RelayRunAnnouncementService announceStored", () => {
    it("tells the results already stored under the same keys, so it may run twice", async () => {
        const { service, em, transaction, bus, logger } = await build()
        const page = [relayEventRow(), relayDoctorRow()]
        queueQueryBuilders(em, [{ getMany: page }, { getMany: page }])

        await expect(service.announceStored()).resolves.toBe(2)
        await expect(service.announceStored()).resolves.toBe(2)

        const keys = bus.publish.mock.calls.map((call) => call[2])
        expect(keys.slice(0, 2)).toEqual(keys.slice(2))
        expect(transaction.commits).toBe(2)
        expect(logger.info).toHaveBeenLastCalledWith("relay.stored_runs_announced", { told: 2 })
    })
})

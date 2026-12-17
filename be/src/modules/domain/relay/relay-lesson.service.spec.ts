import { Test } from "@nestjs/testing"
import { mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { isBugRun, RelayLessonService } from "./relay-lesson.service"

describe("RelayLessonService", () => {
    it("reads newest check runs and joins their latest log output", async () => {
        const em = mockEntityManager({ count: [RelayEventEntity, 1] })
        const event = Object.assign(new RelayEventEntity(), {
            checkId: "dup",
            kind: "check.result",
            runId: "run-1",
            slot: "scenario",
            ref: null,
            passed: true,
            exitCode: 0,
            durationMs: 120,
            commitSha: "abc1234",
            detail: { guardsOff: [], concepts: ["idempotency"] },
            createdAt: new Date("2026-11-17T00:00:00.000Z"),
        })
        const log = Object.assign(new RelayEventEntity(), {
            checkId: "dup",
            kind: "log",
            runId: "run-1",
            body: "ok",
            createdAt: new Date("2026-11-17T00:00:01.000Z"),
        })
        queueQueryBuilders(em, [{ getMany: [log, event] }])

        const moduleRef = await Test.createTestingModule({
            providers: [RelayLessonService, { provide: CAREER_ENTITY_MANAGER, useValue: em }],
        }).compile()
        const service = moduleRef.get(RelayLessonService)

        const runs = await service.runs("learner-1", "outbox")
        expect(runs).toHaveLength(1)
        expect(runs[0]).toMatchObject({ scenarioId: "dup", status: "passed", output: "ok" })
        expect(await service.hasEvents("learner-1", "outbox")).toBe(true)
        expect(isBugRun({ scenarioId: "bug:b1" })).toBe(true)
        expect(isBugRun({ scenarioId: "dup" })).toBe(false)
    })
})

import { Test } from "@nestjs/testing"
import { mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RelayHarnessService } from "./relay-harness.service"

describe("RelayHarnessService", () => {
    it("returns newest build, doctor and trial results", async () => {
        const em = mockEntityManager()
        const buildRow = Object.assign(new RelayEventEntity(), {
            taskId: "harness:build:agent-cli",
            checkId: "stage-1",
            ref: "e2e-1",
            passed: true,
            commitSha: "abc1234",
            detail: { why: "ok" },
            createdAt: new Date("2026-11-17T00:00:00.000Z"),
        })
        const doctorRow = Object.assign(new RelayEventEntity(), {
            taskId: "harness:doctor",
            checkId: "probe-1",
            ref: "claude",
            passed: false,
            commitSha: null,
            detail: { reason: "missing-hook" },
            createdAt: new Date("2026-11-17T00:01:00.000Z"),
        })
        const trialRow = Object.assign(new RelayEventEntity(), {
            taskId: "harness:trial",
            checkId: "trap-1",
            ref: "codex",
            passed: true,
            commitSha: null,
            detail: { verdict: "held" },
            createdAt: new Date("2026-11-17T00:02:00.000Z"),
        })
        queueQueryBuilders(em, [{ getMany: [buildRow] }, { getMany: [doctorRow] }, { getMany: [trialRow] }])

        const moduleRef = await Test.createTestingModule({
            providers: [RelayHarnessService, { provide: CAREER_ENTITY_MANAGER, useValue: em }],
        }).compile()
        const service = moduleRef.get(RelayHarnessService)

        const builds = await service.buildResults("learner-1")
        expect(builds).toEqual([
            {
                taskId: "harness:build:agent-cli",
                checkId: "stage-1",
                ref: "e2e-1",
                passed: true,
                commit: "abc1234",
                why: "ok",
                detail: { why: "ok" },
                at: "2026-11-17T00:00:00.000Z",
            },
        ])
        const doctors = await service.doctorResults("learner-1")
        expect(doctors[0]?.why).toBe("missing-hook")
        const trials = await service.trialResults("learner-1")
        expect(trials[0]?.checkId).toBe("trap-1")
    })
})

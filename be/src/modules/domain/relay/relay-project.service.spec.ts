import { Test } from "@nestjs/testing"
import { mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RelayProjectService } from "./relay-project.service"

describe("RelayProjectService", () => {
    it("maps check results oldest first", async () => {
        const em = mockEntityManager()
        const row = Object.assign(new RelayEventEntity(), {
            eventId: "11111111-1111-4111-8111-111111111111",
            runId: "run-1",
            conceptId: "idempotency",
            slot: "test",
            ref: "handles retries",
            passed: true,
            commitSha: "abc1234",
            createdAt: new Date("2026-11-17T00:00:00.000Z"),
        })
        queueQueryBuilders(em, [{ getMany: [row] }])

        const moduleRef = await Test.createTestingModule({
            providers: [RelayProjectService, { provide: CAREER_ENTITY_MANAGER, useValue: em }],
        }).compile()
        const service = moduleRef.get(RelayProjectService)

        const results = await service.checkResults({
            learnerId: "learner-1",
            projectId: "proj-1",
            after: null,
        })
        expect(results).toEqual([
            {
                eventId: "11111111-1111-4111-8111-111111111111",
                runId: "run-1",
                conceptId: "idempotency",
                slot: "test",
                ref: "handles retries",
                passed: true,
                commit: "abc1234",
                at: new Date("2026-11-17T00:00:00.000Z"),
            },
        ])
    })
})

describe("RelayProjectService slots and paging", () => {
    it("reads only results after the cursor and maps unknown slots and missing facts to defaults", async () => {
        const em = mockEntityManager()
        const at = new Date("2026-11-17T00:00:00.000Z")
        const rowOf = (slot: string | null) =>
            Object.assign(new RelayEventEntity(), {
                eventId: `e-${slot ?? "none"}`,
                runId: "run-1",
                conceptId: null,
                slot,
                ref: null,
                passed: null,
                commitSha: null,
                createdAt: at,
            })
        const [qb] = queueQueryBuilders(em, [
            { getMany: [rowOf("probe"), rowOf("e2e"), rowOf("code-read"), rowOf("scenario"), rowOf(null)] },
        ])
        const moduleRef = await Test.createTestingModule({
            providers: [RelayProjectService, { provide: CAREER_ENTITY_MANAGER, useValue: em }],
        }).compile()
        const after = new Date("2026-11-16T00:00:00.000Z")

        const results = await moduleRef
            .get(RelayProjectService)
            .checkResults({ learnerId: "learner-1", projectId: "proj-1", after })

        expect(results.map((result) => result.slot)).toEqual(["probe", "e2e", "code-read", "test", "test"])
        expect(results[0]).toEqual(expect.objectContaining({ conceptId: "", ref: "", passed: false, commit: null }))
        expect(qb?.callsOf("andWhere")).toContainEqual(["e.createdAt > :after", { after }])
    })
})

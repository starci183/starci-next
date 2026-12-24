import { Test } from "@nestjs/testing"
import { mock, mockEntityManager } from "@starci/jest-preset"
import type { HarnessBuildProvedPayload } from "@modules/events/learning"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { EXPERIENCE_PRODUCER, type ExperienceProducer } from "./experience-producer.port"
import { HarnessExperienceService } from "./harness-experience.service"
import { CareerExperienceItemEntity } from "./persistence/entities/career-experience-item.entity"

const PROVED: HarnessBuildProvedPayload = {
    learnerId: "20000000-0000-4000-8000-000000000002",
    buildId: "agent-cli",
    runs: [
        { ref: "777-1", at: "2026-11-17T03:00:00.000Z" },
        { ref: "700-1", at: "2026-11-16T03:00:00.000Z" },
    ],
    slotValues: {
        vi: { build: "Agent dong lenh", stages: "1", ci: "#777-1 (abc1234)" },
        en: { build: "Agent CLI", stages: "1", ci: "#777-1 (abc1234)" },
    },
    stages: [{ criterion: "Mot", level: 2, evidenceQuote: "e2e: a" }],
}

const itemAt = (at: string, state = "ai-graded"): CareerExperienceItemEntity =>
    Object.assign(new CareerExperienceItemEntity(), {
        itemId: "i-1",
        state,
        evidence: [{ kind: "ci-run", ref: "700-1", proofForm: "signed-ci", at }],
    })

const build = async (items: ReadonlyArray<CareerExperienceItemEntity> = []) => {
    const em = mockEntityManager({ find: [CareerExperienceItemEntity, [...items]] })
    const producer = mock<ExperienceProducer>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessExperienceService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: EXPERIENCE_PRODUCER, useValue: producer },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessExperienceService), producer }
}

describe("HarnessExperienceService record", () => {
    it("makes the CV item of a proved build, resting on its attested CI runs and needing no project", async () => {
        const { service, producer } = await build()

        await expect(service.record(PROVED)).resolves.toBe(true)

        expect(producer.produce).toHaveBeenCalledWith({
            learnerId: PROVED.learnerId,
            itemType: "harness.build-proved",
            subject: "agent-cli",
            projectId: null,
            evidence: [
                { kind: "ci-run", ref: "777-1", proofForm: "signed-ci", at: "2026-11-17T03:00:00.000Z" },
                { kind: "ci-run", ref: "700-1", proofForm: "signed-ci", at: "2026-11-16T03:00:00.000Z" },
            ],
            slotValues: PROVED.slotValues,
            grade: { result: "pass", criteria: PROVED.stages },
        })
    })

    it("regrades the item when a newer run proved the build again", async () => {
        const { service, producer } = await build([itemAt("2026-11-16T03:00:00.000Z")])

        await expect(service.record(PROVED)).resolves.toBe(true)

        expect(producer.produce).toHaveBeenCalledTimes(1)
    })

    it.each(["ai-graded", "returned", "revoked"])(
        "changes nothing for a fact the %s item already rests on, so a replay or a backfill never moves it",
        async (state) => {
            const { service, producer } = await build([itemAt("2026-11-17T03:00:00.000Z", state)])

            await expect(service.record(PROVED)).resolves.toBe(false)

            expect(producer.produce).not.toHaveBeenCalled()
        },
    )
})

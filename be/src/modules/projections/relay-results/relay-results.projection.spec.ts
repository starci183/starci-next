import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { HarnessRelayResultProjectionEntity } from "./harness-relay-result.projection-entity"
import { LessonRelayRunProjectionEntity } from "./lesson-relay-run.projection-entity"
import { RelayResultsProjection } from "./relay-results.projection"

const NOW = new Date("2026-11-17T04:00:00.000Z")
const RAN_AT = "2026-11-17T03:00:00.000Z"
const LEARNER = "20000000-0000-4000-8000-000000000002"
const EVENT = "40000000-0000-4000-8000-000000000004"

const RESULT = {
    learnerId: LEARNER,
    slot: "harness-doctor",
    taskId: "harness:doctor",
    checkId: "hooks",
    ref: null,
    passed: false,
    commit: null,
    why: "no-hook",
    detail: { status: "failed" },
    at: RAN_AT,
}

const build = async (em = mockEntityManager()) => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            RelayResultsProjection,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return moduleRef.get(RelayResultsProjection)
}

describe("RelayResultsProjection writes", () => {
    it("keeps one row per check and replaces it only with a result that is not older", async () => {
        const em = mockEntityManager()
        const [harness, lesson] = queueQueryBuilders(em, [{ execute: {} }, { execute: {} }])
        const projection = await build(em)

        await projection.recomputeHarnessResult({ payload: RESULT, sourceEventId: EVENT })
        await projection.recomputeLessonRun({
            payload: { learnerId: LEARNER, lessonId: "idem", scenarioId: "retry", slot: null, passed: false, at: RAN_AT },
            sourceEventId: EVENT,
        })

        expect(harness?.callsOf("values")[0]?.[0]).toMatchObject({
            learnerId: LEARNER,
            ref: "",
            why: "no-hook",
            ranAt: new Date(RAN_AT),
            sourceEventId: EVENT,
            updatedAt: NOW,
        })
        expect(harness?.callsOf("orUpdate")[0]?.slice(1)).toEqual([
            ["learner_id", "slot", "task_id", "check_id", "ref"],
            { overwriteCondition: { where: "harness_relay_results.ranAt <= EXCLUDED.ran_at" } },
        ])
        expect(lesson?.callsOf("orUpdate")[0]?.slice(1)).toEqual([
            ["learner_id", "lesson_id", "scenario_id"],
            { overwriteCondition: { where: "lesson_relay_runs.ranAt <= EXCLUDED.ran_at" } },
        ])
    })
})

describe("RelayResultsProjection reads", () => {
    it("answers the learner's own /harness results of the asked kind", async () => {
        const row = Object.assign(new HarnessRelayResultProjectionEntity(), {
            ...RESULT,
            ref: "",
            commitSha: null,
            ranAt: new Date(RAN_AT),
        })
        const em = mockEntityManager({ find: [HarnessRelayResultProjectionEntity, [row]] })
        const projection = await build(em)

        await expect(projection.getDoctorResults(LEARNER)).resolves.toEqual([
            {
                taskId: "harness:doctor",
                checkId: "hooks",
                ref: null,
                passed: false,
                commit: null,
                why: "no-hook",
                detail: { status: "failed" },
                at: RAN_AT,
            },
        ])
        await projection.getBuildResults(LEARNER)
        await projection.getTrialResults(LEARNER)

        expect(em.find.mock.calls.map((call) => call[1]?.where)).toEqual([
            { learnerId: LEARNER, slot: "harness-doctor" },
            { learnerId: LEARNER, slot: "harness-stage" },
            { learnerId: LEARNER, slot: "harness-trial" },
        ])
    })

    it("answers the learner's lesson runs as passed or failed", async () => {
        const rows = [true, false].map((passed, index) =>
            Object.assign(new LessonRelayRunProjectionEntity(), { scenarioId: `s${index}`, slot: null, passed }),
        )
        const projection = await build(mockEntityManager({ find: [LessonRelayRunProjectionEntity, rows] }))

        await expect(projection.getRuns(LEARNER, "idem")).resolves.toEqual([
            { slot: null, status: "passed", scenarioId: "s0" },
            { slot: null, status: "failed", scenarioId: "s1" },
        ])
    })
})

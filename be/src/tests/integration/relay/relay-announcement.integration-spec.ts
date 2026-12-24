import { fakeIds } from "@starci/jest-preset"
import { RelayRunAnnouncementService } from "@modules/domain/relay"
import { RelayResultsProjection } from "@modules/projections/relay-results"
import { persistRelayResult, type StoredRelayResult } from "../../fixtures/builders/relay-event.builder"
import { relayAnnouncementWorld } from "../../world/announcement-world.options"
import { drainRunsOf } from "../../world/project-streak-world.options"
import { useTestWorld } from "../../world/use-test-world"

const BEFORE = "2026-11-17T00:00:00.000Z"
const LATER = "2026-11-18T00:00:00.000Z"

/** A doctor probe of a learner's machine. */
const doctorOf = (eventId: string, learnerId: string, passed: boolean, at: string): StoredRelayResult => ({
    eventId,
    learnerId,
    taskId: "harness:doctor",
    checkId: "hooks",
    slot: "harness-doctor",
    ref: "claude",
    passed,
    at,
})

/** A lesson scenario a learner ran. */
const lessonOf = (eventId: string, learnerId: string, passed: boolean, at: string): StoredRelayResult => ({
    eventId,
    learnerId,
    taskId: "lesson:idem",
    checkId: "retry",
    slot: "scenario",
    ref: null,
    passed,
    at,
})

/**
 * `cli career announce-relay-runs` (integration): the results career stored before learning kept its own copy reach that copy over
 * the real outbox and inbox. The command may run any number of times: learning holds the newest result of each check, once.
 */
describe("announcing the stored relay results (integration)", () => {
    const { transport, modules } = relayAnnouncementWorld()
    const world = useTestWorld({ modules })
    const ids = fakeIds("a11a0001")
    const run = async (): Promise<void> => {
        await world.resolve(RelayRunAnnouncementService).announceStored()
        await drainRunsOf(world)
    }
    const known = async (learnerId: string) => ({
        doctor: await world.resolve(RelayResultsProjection).getDoctorResults(learnerId),
        lesson: await world.resolve(RelayResultsProjection).getRuns(learnerId, "idem"),
    })

    it("fills learning's copy with the newest result of each check, and a second run or delivery changes nothing", async () => {
        const learner = ids.next()
        await persistRelayResult(world.db.primary, doctorOf(ids.next(), learner, true, LATER))
        await persistRelayResult(world.db.primary, doctorOf(ids.next(), learner, false, BEFORE))
        await persistRelayResult(world.db.primary, lessonOf(ids.next(), learner, false, BEFORE))
        expect(await known(learner)).toEqual({ doctor: [], lesson: [] })

        await run()

        const first = await known(learner)
        expect(first.doctor).toEqual([expect.objectContaining({ checkId: "hooks", passed: true, at: LATER })])
        expect(first.lesson).toEqual([{ slot: "scenario", status: "failed", scenarioId: "retry" }])

        await run()
        await transport.redeliver()

        expect(await known(learner)).toEqual(first)
    })

    it("does not bring an old result back over one that arrived since", async () => {
        const learner = ids.next()
        await persistRelayResult(world.db.primary, lessonOf(ids.next(), learner, false, BEFORE))
        await run()
        await persistRelayResult(world.db.primary, lessonOf(ids.next(), learner, true, LATER))
        await run()

        await transport.redeliver()

        expect((await known(learner)).lesson).toEqual([{ slot: "scenario", status: "passed", scenarioId: "retry" }])
    })
})

import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { LessonError, LessonErrorCode, LessonReadService, type LessonView } from "@modules/domain/lesson"
import { AttemptGuestService } from "./attempt-guest.service"
import { AttemptMarkService } from "./attempt-mark.service"
import { AttemptProgressService } from "./attempt-progress.service"
import { AttemptReadService } from "./attempt-read.service"
import { ATTEMPT_RELAY_RUNS, type AttemptRelayRun, type AttemptRelayRuns } from "./attempt-relay.port"

const LEARNER = "learner-1"

const sectionOf = (id: string, locked = false) => ({ id, locked })

const scenarioOf = (id: string, hint: string | null) => ({ id, hint, isHintLocked: false })

/** A lesson view carrying only the fields the progress service reads. */
const viewOf = (
    scenarios: ReadonlyArray<ReturnType<typeof scenarioOf>> | null,
    sections = [sectionOf("sec-1"), sectionOf("sec-2", true)],
    lockedParts: ReadonlyArray<string> = [],
): LessonView => {
    const view = mock<LessonView>()
    Object.assign(view, { id: "demo", sections, essential: scenarios === null ? null : { lockedParts, scenarios } })
    return view
}

/** Builds the service; `withRuns` false leaves the optional relay port unwired. */
const build = async (relayed: ReadonlyArray<AttemptRelayRun> = [], withRuns = true) => {
    const guests = mock<AttemptGuestService>({
        claim: jest.fn().mockResolvedValue({ claimed: 2, skipped: 1 }),
    })
    const attempts = mock<AttemptReadService>({
        progress: jest.fn().mockResolvedValue({ lessonId: "demo", attempts: [], outcomes: [], phases: [] }),
    })
    const marks = mock<AttemptMarkService>({
        readSectionIds: jest.fn().mockResolvedValue(["sec-1"]),
        markSectionRead: jest.fn().mockResolvedValue(undefined),
        useHint: jest.fn().mockResolvedValue(undefined),
        hintUses: jest.fn().mockResolvedValue(new Map([["demo", new Set(["used"])]])),
    })
    const lessons = mock<LessonReadService>({
        read: jest.fn(),
        find: jest.fn(),
    })
    const runs = mock<AttemptRelayRuns>({
        runs: jest.fn().mockResolvedValue(relayed),
    })
    const moduleRef = withRuns
        ? await Test.createTestingModule({
              providers: [
                  AttemptProgressService,
                  { provide: AttemptGuestService, useValue: guests },
                  { provide: AttemptReadService, useValue: attempts },
                  { provide: AttemptMarkService, useValue: marks },
                  { provide: LessonReadService, useValue: lessons },
                  { provide: ATTEMPT_RELAY_RUNS, useValue: runs },
              ],
          }).compile()
        : await Test.createTestingModule({
              providers: [
                  AttemptProgressService,
                  { provide: AttemptGuestService, useValue: guests },
                  { provide: AttemptReadService, useValue: attempts },
                  { provide: AttemptMarkService, useValue: marks },
                  { provide: LessonReadService, useValue: lessons },
              ],
          }).compile()
    return { service: moduleRef.get(AttemptProgressService), guests, marks, lessons, runs }
}

describe("AttemptProgressService progressWithReads", () => {
    it("combines attempt progress with read section ids", async () => {
        const { service } = await build()

        await expect(service.progressWithReads(LEARNER, "demo", "vi")).resolves.toMatchObject({
            lessonId: "demo",
            readSectionIds: ["sec-1"],
        })
    })
})

describe("AttemptProgressService readLessonWithHints", () => {
    it("withholds every hint from a guest reading the free projection", async () => {
        const { service, lessons } = await build()
        lessons.read.mockResolvedValue(viewOf([scenarioOf("s1", "look at the guard"), scenarioOf("s2", null)]))

        const view = await service.readLessonWithHints("demo", "en")

        expect(lessons.read).toHaveBeenCalledWith({ id: "demo", locale: "en", isPremium: false })
        expect(view.essential?.scenarios).toEqual([
            { id: "s1", hint: null, isHintLocked: true },
            { id: "s2", hint: null, isHintLocked: false },
        ])
    })

    it("returns a guest view with no essential part as it is", async () => {
        const { service, lessons } = await build()
        const plain = viewOf(null)
        lessons.read.mockResolvedValue(plain)

        await expect(service.readLessonWithHints("demo", "vi")).resolves.toBe(plain)
    })

    it("unlocks hints the learner used or whose scenario run failed outside the challenge slot", async () => {
        const { service, lessons, marks, runs } = await build([
            { slot: "scenario", status: "failed", scenarioId: "failed-run" },
            { slot: "challenge", status: "failed", scenarioId: "challenge-run" },
            { slot: "scenario", status: "passed", scenarioId: "passed-run" },
        ])
        lessons.find.mockResolvedValue(
            viewOf([
                scenarioOf("used", "h1"),
                scenarioOf("failed-run", "h2"),
                scenarioOf("challenge-run", "h3"),
                scenarioOf("passed-run", "h4"),
            ]),
        )

        const view = await service.readLessonWithHints("demo", "vi", LEARNER)

        expect(runs.runs).toHaveBeenCalledWith(LEARNER, "demo")
        expect(marks.hintUses).toHaveBeenCalledWith(LEARNER, ["demo"])
        expect(view.essential?.scenarios.map((scenario) => scenario.hint)).toEqual(["h1", "h2", null, null])
    })

    it("skips the hint lookups when no scenario has a hint", async () => {
        const { service, lessons, marks } = await build()
        const plain = viewOf([scenarioOf("s1", null)])
        lessons.find.mockResolvedValue(plain)

        await expect(service.readLessonWithHints("demo", "vi", LEARNER)).resolves.toBe(plain)
        expect(marks.hintUses).not.toHaveBeenCalled()
    })

    it("unlocks only used hints when no relay of runs is wired", async () => {
        const { service, lessons } = await build([], false)
        lessons.find.mockResolvedValue(viewOf([scenarioOf("used", "h1"), scenarioOf("other", "h2")]))

        const view = await service.readLessonWithHints("demo", "vi", LEARNER)

        expect(view.essential?.scenarios.map((scenario) => scenario.hint)).toEqual(["h1", null])
    })
})

describe("AttemptProgressService claimGuestProgress", () => {
    it("claims answers and marks only readable sections, reading each lesson once", async () => {
        const { service, guests, lessons, marks } = await build()
        lessons.find
            .mockResolvedValueOnce(viewOf(null))
            .mockRejectedValueOnce(new LessonError({ code: LessonErrorCode.NotFound }))

        const result = await service.claimGuestProgress(LEARNER, [], [
            { lessonId: "demo", sectionId: "sec-1" },
            { lessonId: "demo", sectionId: "sec-2" },
            { lessonId: "demo", sectionId: "unknown" },
            { lessonId: "gone", sectionId: "sec-1" },
        ])

        expect(result).toEqual({ answersClaimed: 2, answersSkipped: 1, sectionsClaimed: 1, sectionsSkipped: 3 })
        expect(guests.claim).toHaveBeenCalledWith(LEARNER, [])
        expect(lessons.find).toHaveBeenCalledTimes(2)
        expect(lessons.find).toHaveBeenLastCalledWith({ id: "gone", locale: "vi", learnerId: LEARNER })
        expect(marks.markSectionRead).toHaveBeenCalledTimes(1)
        expect(marks.markSectionRead).toHaveBeenCalledWith(LEARNER, "demo", "sec-1")
    })

    it("rethrows a failure that is not a lesson refusal", async () => {
        const { service, lessons } = await build()
        lessons.find.mockRejectedValue(new Error("database down"))

        await expect(
            service.claimGuestProgress(LEARNER, [], [{ lessonId: "demo", sectionId: "sec-1" }]),
        ).rejects.toThrow("database down")
    })
})

describe("AttemptProgressService markSectionReadForLearner", () => {
    it("marks a readable section and returns the read ids", async () => {
        const { service, lessons, marks } = await build()
        lessons.find.mockResolvedValue(viewOf(null))

        await expect(service.markSectionReadForLearner(LEARNER, "demo", "sec-1")).resolves.toEqual(["sec-1"])
        expect(marks.markSectionRead).toHaveBeenCalledWith(LEARNER, "demo", "sec-1")
    })

    it("refuses an unknown section as LESSON_NOT_FOUND and a locked one as LESSON_PREMIUM_REQUIRED", async () => {
        const { service, lessons, marks } = await build()
        lessons.find.mockResolvedValue(viewOf(null))

        await expect(service.markSectionReadForLearner(LEARNER, "demo", "nope")).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
        await expect(service.markSectionReadForLearner(LEARNER, "demo", "sec-2")).rejects.toMatchObject({
            code: LessonErrorCode.PremiumRequired,
        })
        expect(marks.markSectionRead).not.toHaveBeenCalled()
    })
})

describe("AttemptProgressService revealHintForLearner", () => {
    it("records the hint use and returns the hint", async () => {
        const { service, lessons, marks } = await build()
        lessons.find.mockResolvedValue(viewOf([scenarioOf("s1", "look at the guard")]))

        await expect(service.revealHintForLearner(LEARNER, "demo", "s1", "en")).resolves.toEqual({
            scenarioId: "s1",
            hint: "look at the guard",
        })
        expect(marks.useHint).toHaveBeenCalledWith(LEARNER, "demo", "s1")
    })

    it("refuses while scenarios are locked behind Premium", async () => {
        const { service, lessons, marks } = await build()
        lessons.find.mockResolvedValue(viewOf([scenarioOf("s1", "h")], undefined, ["3-scenarios"]))

        await expect(service.revealHintForLearner(LEARNER, "demo", "s1", "vi")).rejects.toMatchObject({
            code: LessonErrorCode.PremiumRequired,
        })
        expect(marks.useHint).not.toHaveBeenCalled()
    })

    it("refuses a scenario with no hint as LESSON_NOT_FOUND", async () => {
        const { service, lessons } = await build()
        lessons.find.mockResolvedValue(viewOf([scenarioOf("s1", null)]))

        await expect(service.revealHintForLearner(LEARNER, "demo", "s1", "vi")).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
        await expect(service.revealHintForLearner(LEARNER, "demo", "missing", "vi")).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
    })
})

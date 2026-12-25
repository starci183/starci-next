import { fakeIds } from "@starci/jest-preset"
import { AttemptProofAnnouncementService } from "@modules/domain/attempt"
import { EssentialsRegradeService, ExperienceReadService, ExperienceService } from "@modules/domain/career"
import { LessonCatalogAnnouncementService } from "@modules/domain/lesson"
import { CareerContentProjection } from "@modules/projections/career-content"
import { LessonCatalogProjection } from "@modules/projections/lesson-catalog"
import { LessonProgressProjection } from "@modules/projections/lesson-progress"
import { persistCareerPremium } from "../../fixtures/builders/career-premium.builder"
import { produceParamsOf } from "../../fixtures/builders/career.builder"
import { persistProvedOutcome } from "../../fixtures/builders/lesson-outcome.builder"
import { DEMO_ESSENTIAL, persistDemoLesson, runnableDemoContentOf } from "../../fixtures/builders/lesson.builder"
import { lessonAnnouncementWorld } from "../../world/cv-announcement-world.options"
import { drainRunsOf } from "../../world/project-streak-world.options"
import { useTestWorld } from "../../world/use-test-world"

const LESSON = "demo-lesson"
const PROJECT = "p-1"
const OUTCOMES = ["demo--o1", "demo--o2"]
const PROVED = OUTCOMES.map((id) => ({ id, proved: 2 }))

/**
 * What `cli lessons announce-catalog`, `cli lessons announce-progress` and `cli career regrade-essentials` run (integration): the lessons
 * and proofs that are older than their events reach the career database over the real outbox and inbox, and the item a learner already had
 * gets its grade. Each command may run any number of times and in any order.
 */
describe("announcing the stored lessons and proofs (integration)", () => {
    const { transport, modules } = lessonAnnouncementWorld()
    const world = useTestWorld({ modules })
    const ids = fakeIds("a11a0003")

    /** A learner with Premium, both outcomes proved, and an item that was graded while career knew no lesson. */
    const learnerWithItem = async (): Promise<string> => {
        const learnerId = ids.next()
        await persistCareerPremium(world.db.primary, learnerId)
        await Promise.all(OUTCOMES.map((outcomeId) => persistProvedOutcome(world.db.primary, { learnerId, lessonId: LESSON, outcomeId })))
        await world.resolve(ExperienceService).produce(
            produceParamsOf({
                learnerId,
                subject: `${LESSON}@${PROJECT}`,
                projectId: PROJECT,
                grade: { result: "fail", criteria: [] },
            }),
        )
        return learnerId
    }
    const known = async (learnerId: string) => ({
        lesson: await world.resolve(LessonCatalogProjection).getLessonOutcomes({ id: LESSON, locale: "en" }),
        proofs: await world.resolve(LessonProgressProjection).getProgress({ learnerId, lessonId: LESSON }),
        items: (await world.resolve(ExperienceReadService).mine({ learnerId, state: null })).items,
    })
    const announceCatalog = async (): Promise<void> => {
        await world.resolve(LessonCatalogAnnouncementService).announceAll()
        await drainRunsOf(world)
    }
    const announceProgress = async (): Promise<void> => {
        await world.resolve(AttemptProofAnnouncementService).announceAll()
        await drainRunsOf(world)
    }

    beforeAll(() => persistDemoLesson(world.db.primary))

    it("fills career and grades the waiting item, and nothing changes when all of it runs or arrives again", async () => {
        const learner = await learnerWithItem()
        const before = await known(learner)
        expect(before).toMatchObject({ lesson: null, proofs: { outcomes: [] }, items: [{ state: "practising" }] })

        await announceCatalog()
        await announceProgress()

        const first = await known(learner)
        expect(first.lesson?.learningOutcomes.map((outcome) => outcome.id)).toEqual(OUTCOMES)
        expect([...first.proofs.outcomes].sort((a, b) => a.id.localeCompare(b.id))).toEqual(PROVED)
        expect(first.items).toEqual([expect.objectContaining({ state: "ai-graded" })])

        await announceCatalog()
        await announceProgress()
        await world.resolve(EssentialsRegradeService).regradeAll()
        await transport.redeliver()

        expect(await known(learner)).toEqual(first)
    })
})

/** The runnable part of a lesson that is older than its event (integration): `cli lessons announce-catalog` brings it to career too. */
describe("announcing what a stored lesson runs (integration)", () => {
    const { transport, modules } = lessonAnnouncementWorld()
    const world = useTestWorld({ modules })
    const heldByCareer = async () => ({
        runnable: await world.resolve(CareerContentProjection).getRunnable(LESSON),
        source: await world.resolve(CareerContentProjection).getSourceArchive(LESSON),
    })

    it("fills the definition and the source of the live lesson once, and nothing changes when it runs or arrives again", async () => {
        await persistDemoLesson(world.db.primary, {}, runnableDemoContentOf())
        expect(await heldByCareer()).toEqual({ runnable: null, source: null })

        await world.resolve(LessonCatalogAnnouncementService).announceAll()
        await drainRunsOf(world)

        const first = await heldByCareer()
        expect(first.runnable).toMatchObject({ version: "v1", essential: DEMO_ESSENTIAL, bugs: null })
        expect(first.source?.content.length).toBeGreaterThan(0)

        await world.resolve(LessonCatalogAnnouncementService).announceAll()
        await drainRunsOf(world)
        await transport.redeliver()

        expect(await heldByCareer()).toEqual(first)
    })
})

/** The same commands in the wrong order (integration), in a world that has not heard of the lesson: the last command repairs it. */
describe("announcing the proofs before the lessons (integration)", () => {
    const { modules } = lessonAnnouncementWorld()
    const world = useTestWorld({ modules })
    const learnerId = fakeIds("a11a0004").next()
    const stateOf = async () =>
        (await world.resolve(ExperienceReadService).mine({ learnerId, state: null })).items.map((item) => item.state)

    it("leaves the item waiting until regrade-essentials ran, which changes nothing the second time", async () => {
        await persistDemoLesson(world.db.primary)
        await persistCareerPremium(world.db.primary, learnerId)
        await Promise.all(OUTCOMES.map((outcomeId) => persistProvedOutcome(world.db.primary, { learnerId, lessonId: LESSON, outcomeId })))
        await world.resolve(ExperienceService).produce(
            produceParamsOf({
                learnerId,
                subject: `${LESSON}@${PROJECT}`,
                projectId: PROJECT,
                grade: { result: "fail", criteria: [] },
            }),
        )
        await world.resolve(AttemptProofAnnouncementService).announceAll()
        await drainRunsOf(world)
        await world.resolve(LessonCatalogAnnouncementService).announceAll()
        await drainRunsOf(world)
        expect(await stateOf()).toEqual(["practising"])

        await world.resolve(EssentialsRegradeService).regradeAll()

        const graded = await world.resolve(ExperienceReadService).mine({ learnerId, state: null })
        expect(await stateOf()).toEqual(["ai-graded"])
        await world.resolve(EssentialsRegradeService).regradeAll()
        expect(await world.resolve(ExperienceReadService).mine({ learnerId, state: null })).toEqual(graded)
    })
})

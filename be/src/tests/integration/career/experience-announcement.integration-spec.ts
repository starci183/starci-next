import { fakeIds } from "@starci/jest-preset"
import { ExperienceAnnouncementService, ExperienceReviewService, ExperienceService } from "@modules/domain/career"
import { ProfileExperienceProjection } from "@modules/projections/profile-experience"
import { persistCareerPremium } from "../../fixtures/builders/career-premium.builder"
import { ESSENTIALS_DRAFT, produceParamsOf } from "../../fixtures/builders/career.builder"
import { forgetCareerNews } from "../../world/cv-announcement.sql"
import { experienceAnnouncementWorld } from "../../world/cv-announcement-world.options"
import { drainRunsOf } from "../../world/project-streak-world.options"
import { useTestWorld } from "../../world/use-test-world"

/** A signed item and its learner. */
interface SignedItem {
    readonly learnerId: string
    readonly itemId: string
}

/**
 * What `cli career announce-experience` runs (integration): the items signed before the public CV listened reach the identity database over the
 * real outbox and inbox. The command may run any number of times, and what was revoked since never comes back.
 */
describe("announcing the signed experience (integration)", () => {
    const { transport, modules } = experienceAnnouncementWorld()
    const world = useTestWorld({ modules })
    const ids = fakeIds("a11a0005")
    const teacher = { subject: ids.next(), roles: ["TEACHER"] }
    const run = async (): Promise<void> => {
        await world.resolve(ExperienceAnnouncementService).announceAll()
        await drainRunsOf(world)
    }
    const publicOf = async (learnerId: string) => ({
        verified: await world.resolve(ProfileExperienceProjection).getVerifiedCount(learnerId),
        lines: await world.resolve(ProfileExperienceProjection).getPublicLines({ learnerId, locale: "en" }),
    })
    /** A learner with one signed item they show, which nobody was told about. */
    const signed = async (): Promise<SignedItem> => {
        const learnerId = ids.next()
        await persistCareerPremium(world.db.primary, learnerId)
        const { itemId } = await world.resolve(ExperienceService).produce(produceParamsOf({ learnerId }))
        await world.resolve(ExperienceService).submit({ learnerId, itemId, line: ESSENTIALS_DRAFT })
        await world
            .resolve(ExperienceReviewService)
            .decide({ signer: teacher, decisions: [{ itemId, verdict: "approve", note: null }] })
        await world.resolve(ExperienceService).show({ learnerId, itemId, shownPublicly: true })
        await forgetCareerNews(world.db.primary)
        return { learnerId, itemId }
    }

    it("puts a signed line on the public CV once, however often it runs or is delivered", async () => {
        const { learnerId } = await signed()
        expect(await publicOf(learnerId)).toEqual({ verified: 0, lines: [] })

        await run()

        const first = await publicOf(learnerId)
        expect(first).toMatchObject({ verified: 1, lines: [{ line: ESSENTIALS_DRAFT.en, signerRole: "TEACHER" }] })
        await run()
        await transport.redeliver()
        expect(await publicOf(learnerId)).toEqual(first)
    })

    it("does not bring a revoked line back when the old news arrives late", async () => {
        const { learnerId, itemId } = await signed()
        await run()
        await world.resolve(ExperienceReviewService).revoke({ signer: teacher, itemId, reason: "Wrong evidence" })
        await run()

        await transport.redeliver()

        expect(await publicOf(learnerId)).toEqual({ verified: 0, lines: [] })
    })
})

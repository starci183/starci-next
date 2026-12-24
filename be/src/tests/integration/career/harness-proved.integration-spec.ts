import { fakeIds } from "@starci/jest-preset"
import { ExperienceReadService, ExperienceReviewService, ExperienceService } from "@modules/domain/career"
import { HarnessProvedAnnouncementService } from "@modules/domain/harness"
import { persistPremium } from "../../fixtures/builders/commerce-ledger.builder"
import { persistHarnessBuild, persistStageProof } from "../../fixtures/builders/harness.builder"
import { provedAnnouncementWorld } from "../../world/announcement-world.options"
import { drainRunsOf } from "../../world/project-streak-world.options"
import { useTestWorld } from "../../world/use-test-world"

const BUILD_ID = "agent-cli"
const E2E = ["loop-calls-tool", "loop-stops"]

/** The live record of a build with one stage. */
const BUILD = {
    id: BUILD_ID,
    order: 1,
    title: { vi: "Agent dong lenh", en: "Agent CLI" },
    summary: { vi: "Vong lap", en: "The loop" },
    keys: [],
    runtime: { dir: "source", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    stages: [
        {
            id: "s1",
            order: 1,
            title: { vi: "Vong lap", en: "Loop" },
            summary: { vi: "Goi cong cu", en: "Call a tool" },
            e2e: E2E,
            steps: [],
        },
    ],
    packPaths: [],
}

/**
 * `cli harness announce-proved` (integration): builds proved before career heard of them become CV items over the real outbox and
 * inbox. The command may run any number of times: one build is one item, and what a signer decided about it stands.
 */
describe("announcing the stored harness proof (integration)", () => {
    const { transport, modules } = provedAnnouncementWorld()
    const world = useTestWorld({ modules })
    const ids = fakeIds("a11a0002")
    const run = async (): Promise<void> => {
        await world.resolve(HarnessProvedAnnouncementService).announceStored()
        await drainRunsOf(world)
    }
    const itemsOf = async (learnerId: string) =>
        (await world.resolve(ExperienceReadService).mine({ learnerId, state: null })).items
    const prove = async (learnerId: string, e2e: ReadonlyArray<string>): Promise<void> => {
        await Promise.all(
            e2e.map((e2eId) =>
                persistStageProof(world.db.primary, {
                    learnerId,
                    buildId: BUILD_ID,
                    stageId: "s1",
                    e2eId,
                    runId: "777-1",
                    at: "2026-11-17T03:00:00.000Z",
                }),
            ),
        )
    }

    beforeAll(() => persistHarnessBuild(world.db.primary, BUILD_ID, BUILD))

    it("makes one item of a proved build and none of a half-proved one, however often it runs or is delivered", async () => {
        const proved = ids.next()
        const half = ids.next()
        await prove(proved, E2E)
        await prove(half, E2E.slice(0, 1))

        await run()

        const first = await itemsOf(proved)
        expect(first).toEqual([
            expect.objectContaining({ itemType: "harness.build-proved", subject: BUILD_ID, state: "ai-graded" }),
        ])
        expect(await itemsOf(half)).toEqual([])

        await run()
        await transport.redeliver()

        expect(await itemsOf(proved)).toEqual(first)
        expect(await itemsOf(half)).toEqual([])
    })

    it("leaves an item the teacher revoked revoked", async () => {
        const learner = ids.next()
        const teacher = { subject: ids.next(), roles: ["TEACHER"] }
        await persistPremium(world.db.primary, learner)
        await prove(learner, E2E)
        await run()
        const [made] = await itemsOf(learner)
        const itemId = made?.itemId ?? ""
        const line = made?.draftLine ?? { vi: "", en: "" }
        await world.resolve(ExperienceService).submit({ learnerId: learner, itemId, line })
        await world
            .resolve(ExperienceReviewService)
            .decide({ signer: teacher, decisions: [{ itemId, verdict: "approve", note: null }] })
        await world.resolve(ExperienceReviewService).revoke({ signer: teacher, itemId, reason: "Wrong evidence" })
        const revoked = await itemsOf(learner)
        expect(revoked).toEqual([expect.objectContaining({ itemId, state: "revoked" })])

        await run()

        expect(await itemsOf(learner)).toEqual(revoked)
    })
})

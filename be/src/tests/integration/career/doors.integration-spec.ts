import { persistCareerPremium } from "../../fixtures/builders/career-premium.builder"
import { learnersOf } from "../../fixtures/builders/learner.builder"
import { appApiOf } from "../../world/app-api.client"
import { attemptDoors, type AttemptDoors, type GraphqlBody } from "../../world/attempt-doors.client"
import { identityModules } from "../../world/identity-world.options"
import { ALLOWED_ORIGIN } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

const MY_EXPERIENCE = `query Mine($input: MyExperienceInput!) { myExperience(input: $input) { hiringMinVerified items { itemId } } }`
const REVIEW_QUEUE = `query Queue($input: ReviewQueueInput!) { reviewQueue(input: $input) { role counts { pending } } }`
const DECIDE = `mutation Decide($input: DecideExperienceInput!) { decideExperience(input: $input) { itemId state refusal } }`
const SUBMIT = `mutation Submit($input: SubmitExperienceInput!) { submitExperience(input: $input) { itemId state } }`
const VERIFY = `query Verify($input: VerifyExperienceInput!) { verifyExperience(input: $input) { state signerRole } }`
const UNKNOWN_ITEM = "30000000-0000-4000-8000-0000000000ff"
const LINE = { vi: "line", en: "line" }

/** The learner list as the door answers it. */
interface MyExperienceListBody {
    readonly hiringMinVerified: number
    readonly items: ReadonlyArray<unknown>
}

/** The answer of the learner list door the spec reads. */
interface MyExperienceBody {
    readonly myExperience: MyExperienceListBody
}

/**
 * Career doors (integration): the GraphQL doors of the real career-api app behind the real session guard. A session is required on
 * every door but the public verification, the queue and the decisions refuse a learner without the TEACHER or REVIEWER role, and
 * submitting needs Premium.
 */
describe("career doors (integration)", () => {
    const world = useTestWorld({ modules: identityModules, apps: ["identity-api", "career-api"] })
    const doors = attemptDoors(world)
    const nextLearner = learnersOf("c7")
    const ask: AttemptDoors["ask"] = async <T>(query: string, variables: object, bearer?: string) =>
        (
            await appApiOf(world.apps["career-api"], "career-api").post<GraphqlBody<T>>(
                "/graphql",
                { query, variables },
                { headers: { origin: ALLOWED_ORIGIN, ...(bearer === undefined ? {} : { authorization: bearer }) } },
            )
        ).body

    beforeEach(async () => {
        await doors.reset()
    })

    it.each([
        [MY_EXPERIENCE, { input: {} }],
        [REVIEW_QUEUE, { input: { tab: "pending" } }],
        [DECIDE, { input: { decisions: [{ itemId: UNKNOWN_ITEM, verdict: "approve" }] } }],
    ])("refuses a caller with no session", async (query, variables) => {
        const answer = await ask(query, variables)

        expect(answer.errors?.[0]?.extensions).toMatchObject({
            code: "IDENTITY_UNAUTHENTICATED",
            kind: "unauthenticated",
        })
    })

    it("lists no item for a new learner and refuses them the review queue and the decisions", async () => {
        const { bearer } = await doors.signIn(nextLearner(), false)

        const mine = await ask<MyExperienceBody>(MY_EXPERIENCE, { input: {} }, bearer)
        const queue = await ask(REVIEW_QUEUE, { input: { tab: "pending" } }, bearer)
        const decide = await ask(
            DECIDE,
            { input: { decisions: [{ itemId: UNKNOWN_ITEM, verdict: "approve" }] } },
            bearer,
        )

        expect(mine.data?.myExperience).toEqual({ hiringMinVerified: 3, items: [] })
        expect(queue.errors?.[0]?.extensions).toMatchObject({ code: "CAREER_REVIEW_FORBIDDEN", kind: "forbidden" })
        expect(decide.errors?.[0]?.extensions).toMatchObject({ code: "CAREER_REVIEW_FORBIDDEN", kind: "forbidden" })
    })

    it("refuses Send for review without Premium and does not find an unknown item with it", async () => {
        const free = await doors.signIn(nextLearner(), false)
        const premium = await doors.signIn(nextLearner(), false)
        await persistCareerPremium(doors.db(), premium.subject)
        const input = { input: { itemId: UNKNOWN_ITEM, line: LINE } }

        const refused = await ask(SUBMIT, input, free.bearer)
        const missing = await ask(SUBMIT, input, premium.bearer)

        expect(refused.errors?.[0]?.extensions).toMatchObject({ code: "CAREER_PREMIUM_REQUIRED", kind: "forbidden" })
        expect(missing.errors?.[0]?.extensions).toMatchObject({ code: "CAREER_ITEM_NOT_FOUND", kind: "not-found" })
    })

    it("answers the public verification without a session, and refuses a malformed code", async () => {
        const unknown = await ask(VERIFY, { input: { code: "AAAA-BBBB-CCCC" } })
        const malformed = await ask(VERIFY, { input: { code: "not a code" } })

        expect(unknown.errors?.[0]?.extensions).toMatchObject({ code: "CAREER_ITEM_NOT_FOUND", kind: "not-found" })
        expect(malformed.errors?.[0]?.extensions?.kind).toBe("invalid")
    })
})

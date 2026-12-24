import { appApiOf, type AppHandle } from "./app-api.client"
import type { GraphqlBody } from "./attempt-doors.client"
import type { GuardedApi } from "./disabled-account-world.options"
import { ALLOWED_ORIGIN } from "./test-apps.options"

/** A question of each service's own that needs a session. */
const QUESTION: Readonly<Record<GuardedApi, string>> = {
    "commerce-api": "query { myPremium { isPremium } }",
    "learning-api": "query { streak { current } }",
    "career-api": "query { myExperience(input: {}) { hiringMinVerified } }",
}

/** The services that only verify tokens. */
export const GUARDED_APIS: ReadonlyArray<GuardedApi> = ["commerce-api", "learning-api", "career-api"]

/** The code the service refuses the token with, null when it answers, and `NO_ANSWER` when it does neither. */
export const refusalAt = async (app: AppHandle | undefined, name: GuardedApi, bearer: string): Promise<string | null> => {
    const { body } = await appApiOf(app, name).post<GraphqlBody<object>>(
        "/graphql",
        { query: QUESTION[name] },
        { headers: { origin: ALLOWED_ORIGIN, authorization: bearer } },
    )
    return body.errors?.[0]?.extensions?.code ?? (body.data ? null : "NO_ANSWER")
}

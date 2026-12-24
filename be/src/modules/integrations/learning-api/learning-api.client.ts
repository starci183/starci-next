import { Injectable } from "@nestjs/common"
import { graphqlDataOf, graphqlReadRequestOf, type HttpClient } from "@modules/platform/http"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { isRecord } from "@modules/platform/primitives"
import { LearningApiError, LearningApiErrorCode } from "./errors/learning-api.error"
import { InjectLearningApiHttp, InjectLearningApiOptions } from "./learning-api.decorators"
import type { LearningApiModuleOptions } from "./learning-api.options"
import type { LearningApiGateway } from "./learning-api.port"

/** The one operation this client sends, a door of `be/contracts/learning-api/schema.graphql`. */
const CASES_QUERY = "query CaseStatuses($input: CourseCasesInput!) { courseCases(input: $input) { cases { status } } }"

/** How long a door waits for the answer before it says "try again". */
const TIMEOUT_MS = 5_000

/** The case statuses a GraphQL answer carries, or null when one of them is not a status. */
const statusesIn = (body: unknown): ReadonlyArray<string> | null => {
    const view = graphqlDataOf(body)?.["courseCases"]
    const cases: unknown = isRecord(view) ? view["cases"] : undefined
    if (!Array.isArray(cases)) return null
    const statuses = cases.map((each: unknown) => (isRecord(each) ? each["status"] : undefined))
    return statuses.every((status): status is string => typeof status === "string") ? statuses : null
}

@Injectable()
/**
 * Asks learning-api how the holder of an access token stands in a lab, with that same token: it can only answer for that person. Every
 * failure throws; none reads as an empty answer.
 */
export class LearningApiClient implements LearningApiGateway {
    constructor(
        @InjectLearningApiOptions() private readonly options: LearningApiModuleOptions,
        @InjectLearningApiHttp() private readonly http: HttpClient,
        @InjectIds() private readonly ids: Ids,
    ) {}

    /** The status of every case of a lab, as the lesson page shows it. */
    async courseCaseStatuses(accessToken: string, lessonId: string): Promise<ReadonlyArray<string>> {
        const answer = await this.http
            .request({
                correlationId: this.ids.next(),
                ...graphqlReadRequestOf({
                    graphqlUrl: this.options.graphqlUrl,
                    query: CASES_QUERY,
                    variables: { input: { lessonId } },
                    bearer: accessToken,
                }),
                timeoutMs: TIMEOUT_MS,
            })
            .catch((cause: unknown) => {
                throw new LearningApiError({ code: LearningApiErrorCode.Unavailable, cause })
            })
        const statuses = statusesIn(answer.body)
        if (statuses === null) throw new LearningApiError({ code: LearningApiErrorCode.Unavailable })
        return statuses
    }
}

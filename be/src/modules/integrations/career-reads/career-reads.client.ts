import { Injectable } from "@nestjs/common"
import type { HttpClient } from "@modules/platform/http"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { InjectCareerReadsHttp, InjectCareerReadsOptions } from "./career-reads.decorators"
import type { CareerReadsOptions } from "./career-reads.options"
import { dataOf, projectsIn, verifiedItemsIn } from "./career-reads.policy"
import type {
    CareerProjectsView,
    CareerReadsGateway,
    CareerReadsRequest,
    CareerVerifiedItemView,
} from "./career-reads.port"
import { CareerReadsError, CareerReadsErrorCode } from "./errors/career-reads.error"

/** The doors of `be/contracts/career-api/schema.graphql` this client opens. */
const PROJECTS_QUERY =
    "query LearnerProjects($locale: String!) { projects(input: { locale: $locale }) { id name provedConceptCount " +
    "practisingConceptCount conceptCount doneMilestoneCount milestoneCount } provedProjectConcepts { projectId conceptId provedAt } }"
const VERIFIED_QUERY =
    'query LearnerVerifiedExperience($locale: String!) { myExperience(input: { locale: $locale, state: "verified" }) { items ' +
    "{ itemId subject line { vi en } draftLine { vi en } signature { signedAt } } } }"

/** How long the page waits for career-api before it says the section could not be loaded. */
const TIMEOUT_MS = 5_000

@Injectable()
/**
 * Asks career-api about the holder of an access token, with that same token: it can only answer for that person. A read is a GET,
 * which owes no browser origin. Every failure throws; none reads as an empty list.
 */
export class CareerReadsClient implements CareerReadsGateway {
    constructor(
        @InjectCareerReadsOptions() private readonly options: CareerReadsOptions,
        @InjectCareerReadsHttp() private readonly http: HttpClient,
        @InjectIds() private readonly ids: Ids,
    ) {}

    /** The projects of the learner and the concepts proved in them. */
    async projects(request: CareerReadsRequest): Promise<CareerProjectsView> {
        return projectsIn(await this.ask(PROJECTS_QUERY, request))
    }

    /** The verified experience items of the learner. */
    async verifiedItems(request: CareerReadsRequest): Promise<ReadonlyArray<CareerVerifiedItemView>> {
        return verifiedItemsIn(await this.ask(VERIFIED_QUERY, request), request.locale)
    }

    /** Sends one query and answers its data. */
    private async ask(query: string, request: CareerReadsRequest): Promise<Record<string, unknown>> {
        const variables = JSON.stringify({ locale: request.locale })
        const answer = await this.http
            .request({
                correlationId: this.ids.next(),
                method: "GET",
                url: `${this.options.graphqlUrl}?query=${encodeURIComponent(query)}&variables=${encodeURIComponent(variables)}`,
                // Apollo answers a GET only when a header a plain browser form cannot send is present.
                headers: { authorization: `Bearer ${request.accessToken}`, "apollo-require-preflight": "true" },
                timeoutMs: TIMEOUT_MS,
            })
            .catch((cause: unknown) => {
                throw new CareerReadsError({ code: CareerReadsErrorCode.Unavailable, cause })
            })
        return dataOf(answer.body)
    }
}

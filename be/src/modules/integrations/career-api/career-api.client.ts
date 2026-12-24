import { Injectable } from "@nestjs/common"
import { graphqlDataOf, graphqlReadRequestOf, graphqlRefusalOf, type GraphqlRead, type HttpClient } from "@modules/platform/http"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { isRecord } from "@modules/platform/primitives"
import { CareerApiError, CareerApiErrorCode } from "./errors/career-api.error"
import { InjectCareerApiHttp, InjectCareerApiOptions } from "./career-api.decorators"
import type { CareerApiModuleOptions } from "./career-api.options"
import { dataOf, projectsIn, verifiedItemsIn } from "./career-api.policy"
import type {
    CareerApiDevice,
    CareerApiGateway,
    CareerApiReadRequest,
    CareerProjectsView,
    CareerVerifiedItemView,
} from "./career-api.port"

/** The operations this client sends, each over doors of `be/contracts/career-api/schema.graphql`. */
const DEVICE_SELF_QUERY = "query DeviceSelf { relayDeviceSelf { deviceId learnerId } }"
const PROJECTS_QUERY =
    "query LearnerProjects($locale: String!) { projects(input: { locale: $locale }) { id name provedConceptCount " +
    "practisingConceptCount conceptCount doneMilestoneCount milestoneCount } provedProjectConcepts { projectId conceptId provedAt } }"
const VERIFIED_QUERY =
    'query LearnerVerifiedExperience($locale: String!) { myExperience(input: { locale: $locale, state: "verified" }) { items ' +
    "{ itemId subject line { vi en } draftLine { vi en } signature { signedAt } } } }"

/** How long a door waits for the answer before it says "try again". */
const TIMEOUT_MS = 5_000

/** The refusal of career-api about the token itself; anything else reads as unavailable. */
const DEVICE_REFUSAL = "RELAY_DEVICE_REVOKED"

/** The device a GraphQL answer carries, or null when it does not name both ids. */
const deviceIn = (body: unknown): CareerApiDevice | null => {
    const device = graphqlDataOf(body)?.["relayDeviceSelf"]
    if (!isRecord(device)) return null
    const { deviceId, learnerId } = device
    if (typeof deviceId !== "string" || deviceId === "" || typeof learnerId !== "string" || learnerId === "")
        return null
    return { deviceId, learnerId }
}

@Injectable()
/**
 * Asks career-api about the holder of a token, with that same token, on every call: a revoked device is refused at once, and a learner
 * reads only what is theirs. Every failure throws; none reads as a device or as an empty list.
 */
export class CareerApiClient implements CareerApiGateway {
    constructor(
        @InjectCareerApiOptions() private readonly options: CareerApiModuleOptions,
        @InjectCareerApiHttp() private readonly http: HttpClient,
        @InjectIds() private readonly ids: Ids,
    ) {}

    /** The device this token proves now. */
    async relayDeviceSelf(deviceToken: string): Promise<CareerApiDevice> {
        const body = await this.ask({ query: DEVICE_SELF_QUERY, bearer: deviceToken })
        const device = deviceIn(body)
        if (device !== null) return device
        const isRefused = graphqlRefusalOf(body) === DEVICE_REFUSAL
        throw new CareerApiError({
            code: isRefused ? CareerApiErrorCode.DeviceRefused : CareerApiErrorCode.Unavailable,
        })
    }

    /** The projects of the learner and the concepts proved in them. */
    async projects(request: CareerApiReadRequest): Promise<CareerProjectsView> {
        const { accessToken: bearer, locale } = request
        return projectsIn(dataOf(await this.ask({ query: PROJECTS_QUERY, bearer, variables: { locale } })))
    }

    /** The verified experience items of the learner. */
    async verifiedItems(request: CareerApiReadRequest): Promise<ReadonlyArray<CareerVerifiedItemView>> {
        const { accessToken: bearer, locale } = request
        return verifiedItemsIn(dataOf(await this.ask({ query: VERIFIED_QUERY, bearer, variables: { locale } })), locale)
    }

    /** Sends one query and answers the body as it came. */
    private async ask(read: Omit<GraphqlRead, "graphqlUrl">): Promise<unknown> {
        const answer = await this.http
            .request({
                correlationId: this.ids.next(),
                ...graphqlReadRequestOf({ graphqlUrl: this.options.graphqlUrl, ...read }),
                timeoutMs: TIMEOUT_MS,
            })
            .catch((cause: unknown) => {
                throw new CareerApiError({ code: CareerApiErrorCode.Unavailable, cause })
            })
        return answer.body
    }
}

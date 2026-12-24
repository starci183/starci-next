import { Injectable } from "@nestjs/common"
import { graphqlDataOf, graphqlReadRequestOf, graphqlRefusalOf, type HttpClient } from "@modules/platform/http"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { isRecord } from "@modules/platform/primitives"
import { CareerApiError, CareerApiErrorCode } from "./errors/career-api.error"
import { InjectCareerApiHttp, InjectCareerApiOptions } from "./career-api.decorators"
import type { CareerApiModuleOptions } from "./career-api.options"
import type { CareerApiDevice, CareerApiGateway } from "./career-api.port"

/** The one operation this client sends, a door of `be/contracts/career-api/schema.graphql`. */
const DEVICE_SELF_QUERY = "query DeviceSelf { relayDeviceSelf { deviceId learnerId } }"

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
 * Asks career-api which device a token proves, with that same token, on every call: a revoked device is refused at once. Every failure
 * throws; none reads as a device.
 */
export class CareerApiClient implements CareerApiGateway {
    constructor(
        @InjectCareerApiOptions() private readonly options: CareerApiModuleOptions,
        @InjectCareerApiHttp() private readonly http: HttpClient,
        @InjectIds() private readonly ids: Ids,
    ) {}

    /** The device this token proves now. */
    async relayDeviceSelf(deviceToken: string): Promise<CareerApiDevice> {
        const answer = await this.http
            .request({
                correlationId: this.ids.next(),
                ...graphqlReadRequestOf({
                    graphqlUrl: this.options.graphqlUrl,
                    query: DEVICE_SELF_QUERY,
                    bearer: deviceToken,
                }),
                timeoutMs: TIMEOUT_MS,
            })
            .catch((cause: unknown) => {
                throw new CareerApiError({ code: CareerApiErrorCode.Unavailable, cause })
            })
        const device = deviceIn(answer.body)
        if (device !== null) return device
        const isRefused = graphqlRefusalOf(answer.body) === DEVICE_REFUSAL
        throw new CareerApiError({
            code: isRefused ? CareerApiErrorCode.DeviceRefused : CareerApiErrorCode.Unavailable,
        })
    }
}

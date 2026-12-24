import { Test } from "@nestjs/testing"
import { fakeIds, mock } from "@starci/jest-preset"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { IDS } from "@modules/platform/ids"
import { CareerApiErrorCode } from "./errors/career-api.error"
import { CareerApiClient } from "./career-api.client"
import { CAREER_API_OPTIONS } from "./career-api.decorators"

const build = async () => {
    const http = mock<HttpClient>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            CareerApiClient,
            { provide: CAREER_API_OPTIONS, useValue: { graphqlUrl: "https://api.starci.test/graphql/career" } },
            { provide: HTTP_CLIENT, useValue: http },
            { provide: IDS, useValue: fakeIds("a1") },
        ],
    }).compile()
    return { client: moduleRef.get(CareerApiClient), http }
}

describe("CareerApiClient", () => {
    it("asks for the device with the token in a header and never in the address", async () => {
        const { client, http } = await build()
        http.request.mockResolvedValue({
            status: 200,
            body: { data: { relayDeviceSelf: { deviceId: "d1", learnerId: "l1" } } },
        })

        await expect(client.relayDeviceSelf("device-token")).resolves.toEqual({ deviceId: "d1", learnerId: "l1" })

        const sent = http.request.mock.calls[0]?.[0]
        expect(sent).toMatchObject({ method: "GET", headers: { authorization: "Bearer device-token" } })
        expect(sent?.url).not.toContain("device-token")
    })

    it.each([
        [
            "a revoked device",
            { data: null, errors: [{ extensions: { code: "RELAY_DEVICE_REVOKED" } }] },
            CareerApiErrorCode.DeviceRefused,
        ],
        [
            "any other refusal",
            { data: null, errors: [{ extensions: { code: "HTTP_SECURITY_RATE_LIMITED" } }] },
            CareerApiErrorCode.Unavailable,
        ],
        [
            "a device without its learner",
            { data: { relayDeviceSelf: { deviceId: "d1" } } },
            CareerApiErrorCode.Unavailable,
        ],
        ["an empty answer", undefined, CareerApiErrorCode.Unavailable],
    ])("throws on %s", async (_label, body, code) => {
        const { client, http } = await build()
        http.request.mockResolvedValue({ status: 200, body })

        await expect(client.relayDeviceSelf("device-token")).rejects.toThrow(code)
    })

    it("throws when career-api cannot be reached", async () => {
        const { client, http } = await build()
        http.request.mockRejectedValue(new Error("connect ECONNREFUSED"))

        await expect(client.relayDeviceSelf("device-token")).rejects.toThrow(CareerApiErrorCode.Unavailable)
    })
})

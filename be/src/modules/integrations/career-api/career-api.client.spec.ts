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

const REQUEST = { accessToken: "signed-token", locale: "en" } as const

const PROJECT = {
    id: "p1",
    name: "Shop",
    provedConceptCount: 2,
    practisingConceptCount: 3,
    conceptCount: 6,
    doneMilestoneCount: 1,
    milestoneCount: 3,
}
const PROVED = { projectId: "p1", conceptId: "idempotency", provedAt: "2026-11-17T00:00:00.000Z" }

describe("CareerApiClient projects", () => {
    it("asks with the learner's own token in a header and never in the address", async () => {
        const { client, http } = await build()
        http.request.mockResolvedValue({
            status: 200,
            body: { data: { projects: [PROJECT], provedProjectConcepts: [PROVED] } },
        })

        await expect(client.projects(REQUEST)).resolves.toEqual({ projects: [PROJECT], proved: [PROVED] })

        const sent = http.request.mock.calls[0]?.[0]
        expect(sent).toMatchObject({ method: "GET", headers: { authorization: "Bearer signed-token" } })
        expect(sent?.url.startsWith("https://api.starci.test/graphql/career?query=")).toBe(true)
        expect(sent?.url).not.toContain("signed-token")
    })

    it.each([
        ["a refusal", { status: 200, body: { data: null, errors: [{ message: "no" }] } }],
        ["an answer with errors beside data", { status: 200, body: { data: { projects: [] }, errors: [{}] } }],
        ["a missing list", { status: 200, body: { data: { projects: [PROJECT] } } }],
        [
            "a count that is no number",
            {
                status: 200,
                body: { data: { projects: [{ ...PROJECT, conceptCount: "6" }], provedProjectConcepts: [] } },
            },
        ],
        ["an empty answer", { status: 502, body: undefined }],
    ])("throws on %s instead of reading it as no project", async (_label, answer) => {
        const { client, http } = await build()
        http.request.mockResolvedValue(answer)

        await expect(client.projects(REQUEST)).rejects.toThrow(CareerApiErrorCode.Unavailable)
    })

    it("throws when career-api cannot be reached", async () => {
        const { client, http } = await build()
        http.request.mockRejectedValue(new Error("connect ECONNREFUSED"))

        await expect(client.projects(REQUEST)).rejects.toThrow(CareerApiErrorCode.Unavailable)
    })
})

describe("CareerApiClient verifiedItems", () => {
    it("words a verified item in the asked locale and leaves an unsigned one out", async () => {
        const { client, http } = await build()
        const item = {
            itemId: "i1",
            subject: "subject",
            line: { vi: "Line vi", en: "Line en" },
            draftLine: null,
            signature: { signedAt: "2026-11-16T00:00:00.000Z" },
        }
        http.request.mockResolvedValue({
            status: 200,
            body: {
                data: {
                    myExperience: {
                        items: [
                            item,
                            { ...item, itemId: "i2", signature: null },
                            { ...item, itemId: "i3", line: null },
                        ],
                    },
                },
            },
        })

        await expect(client.verifiedItems(REQUEST)).resolves.toEqual([
            { itemId: "i1", title: "Line en", signedAt: "2026-11-16T00:00:00.000Z" },
            { itemId: "i3", title: "subject", signedAt: "2026-11-16T00:00:00.000Z" },
        ])
    })
})

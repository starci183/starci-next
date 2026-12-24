import { Test } from "@nestjs/testing"
import { fakeIds, mock } from "@starci/jest-preset"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { IDS } from "@modules/platform/ids"
import { LearningApiErrorCode } from "./errors/learning-api.error"
import { LearningApiClient } from "./learning-api.client"
import { LEARNING_API_OPTIONS } from "./learning-api.decorators"

const build = async () => {
    const http = mock<HttpClient>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            LearningApiClient,
            { provide: LEARNING_API_OPTIONS, useValue: { graphqlUrl: "https://api.starci.test/graphql/learning" } },
            { provide: HTTP_CLIENT, useValue: http },
            { provide: IDS, useValue: fakeIds("a1") },
        ],
    }).compile()
    return { client: moduleRef.get(LearningApiClient), http }
}

describe("LearningApiClient", () => {
    it("asks for the cases of one lesson with the learner's own token, in a header only", async () => {
        const { client, http } = await build()
        http.request.mockResolvedValue({
            status: 200,
            body: { data: { courseCases: { cases: [{ status: "green" }, { status: "red" }] } } },
        })

        await expect(client.courseCaseStatuses("signed-token", "saga")).resolves.toEqual(["green", "red"])

        const sent = http.request.mock.calls[0]?.[0]
        expect(sent?.headers).toMatchObject({ authorization: "Bearer signed-token" })
        expect(new URL(sent?.url ?? "").searchParams.get("variables")).toBe('{"input":{"lessonId":"saga"}}')
        expect(sent?.url).not.toContain("signed-token")
    })

    it.each([
        ["a refusal", { data: null, errors: [{ extensions: { code: "COURSE_LESSON_NOT_FOUND" } }] }],
        ["a case without a status", { data: { courseCases: { cases: [{ status: "green" }, {}] } } }],
        ["an empty answer", undefined],
    ])("throws on %s instead of reading it as no case", async (_label, body) => {
        const { client, http } = await build()
        http.request.mockResolvedValue({ status: 200, body })

        await expect(client.courseCaseStatuses("signed-token", "saga")).rejects.toThrow(
            LearningApiErrorCode.Unavailable,
        )
    })

    it("throws when learning-api cannot be reached", async () => {
        const { client, http } = await build()
        http.request.mockRejectedValue(new Error("connect ECONNREFUSED"))

        await expect(client.courseCaseStatuses("signed-token", "saga")).rejects.toThrow(
            LearningApiErrorCode.Unavailable,
        )
    })
})

import { Test } from "@nestjs/testing"
import { fakeIds, mock } from "@starci/jest-preset"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { IDS } from "@modules/platform/ids"
import { CareerReadsClient } from "./career-reads.client"
import { CAREER_READS_OPTIONS } from "./career-reads.decorators"
import { CareerReadsErrorCode } from "./errors/career-reads.error"

const GRAPHQL_URL = "http://career-api:3004/graphql/career"
const REQUEST = { accessToken: "signed-token", locale: "en" } as const

const build = async () => {
    const http = mock<HttpClient>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            CareerReadsClient,
            { provide: CAREER_READS_OPTIONS, useValue: { graphqlUrl: GRAPHQL_URL } },
            { provide: HTTP_CLIENT, useValue: http },
            { provide: IDS, useValue: fakeIds("a1") },
        ],
    }).compile()
    return { client: moduleRef.get(CareerReadsClient), http }
}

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

describe("CareerReadsClient projects", () => {
    it("asks with the learner's own token in a header and never in the address", async () => {
        const { client, http } = await build()
        http.request.mockResolvedValue({
            status: 200,
            body: { data: { projects: [PROJECT], provedProjectConcepts: [PROVED] } },
        })

        await expect(client.projects(REQUEST)).resolves.toEqual({ projects: [PROJECT], proved: [PROVED] })

        const sent = http.request.mock.calls[0]?.[0]
        expect(sent).toMatchObject({ method: "GET", headers: { authorization: "Bearer signed-token" } })
        expect(sent?.url.startsWith(`${GRAPHQL_URL}?query=`)).toBe(true)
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

        await expect(client.projects(REQUEST)).rejects.toThrow(CareerReadsErrorCode.Unavailable)
    })

    it("throws when career-api cannot be reached", async () => {
        const { client, http } = await build()
        http.request.mockRejectedValue(new Error("connect ECONNREFUSED"))

        await expect(client.projects(REQUEST)).rejects.toThrow(CareerReadsErrorCode.Unavailable)
    })
})

describe("CareerReadsClient verifiedItems", () => {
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

import { QdrantErrorCode, VECTOR_INDEX, type VectorIndex } from "@modules/integrations/qdrant"
import { qdrantModules } from "../../world/qdrant-world.options"
import { useTestWorld } from "../../world/use-test-world"

const POINTS = [
    { pointId: "00000000-0000-4000-8000-000000000001", vector: [1, 0, 0], payload: { scope: "a" } },
    { pointId: "00000000-0000-4000-8000-000000000002", vector: [0.9, 0.1, 0], payload: { scope: "a" } },
    { pointId: "00000000-0000-4000-8000-000000000003", vector: [1, 0, 0], payload: { scope: "b" } },
]

/**
 * qdrant (integration): the vector index client against the world's real Qdrant service. It proves the collection is prepared once and
 * the points are stored and searched by cosine under a mandatory filter, that removed points leave the search, and that an unreachable service refuses as the coded
 * QdrantErrorCode.
 */
describe("qdrant (integration)", () => {
    const world = useTestWorld({ modules: qdrantModules })
    const index = (): VectorIndex => world.resolve<VectorIndex>(VECTOR_INDEX)

    beforeEach(async () => {
        await world.infra.qdrant.restore()
        await index().ensure()
        await index().remove(POINTS.map((point) => point.pointId))
    })

    it("prepares the collection idempotently with the app's vector size", async () => {
        await index().ensure()
        await index().ensure()
        await index().upsert(POINTS.slice(0, 1))

        const matches = await index().search([{ key: "scope", any: ["a"] }], [1, 0, 0], 10)
        expect(matches.map((match) => match.pointId)).toEqual([POINTS[0]?.pointId])
    })

    it("stores points and answers the nearest of the filtered scope, nearest first", async () => {
        await index().ensure()
        await index().upsert(POINTS)

        const matches = await index().search([{ key: "scope", any: ["a"] }], [1, 0, 0], 10)

        expect(matches.map((match) => match.pointId)).toEqual([POINTS[0]?.pointId, POINTS[1]?.pointId])
        expect(matches[0]?.score).toBeGreaterThan(matches[1]?.score ?? 1)
    })

    it("moves points to another scope and forgets removed points", async () => {
        await index().ensure()
        await index().upsert(POINTS)
        await index().setPayload([POINTS[1]?.pointId ?? ""], { scope: "b" })
        await index().remove([POINTS[0]?.pointId ?? ""])

        const scopeA = await index().search([{ key: "scope", any: ["a"] }], [1, 0, 0], 10)
        const scopeB = await index().search([{ key: "scope", any: ["b"] }], [1, 0, 0], 10)

        expect(scopeA).toEqual([])
        expect(scopeB.map((match) => match.pointId).sort((left, right) => left.localeCompare(right))).toEqual(
            [POINTS[1]?.pointId ?? "", POINTS[2]?.pointId ?? ""].sort((left, right) => left.localeCompare(right)),
        )
    })

    it("refuses a search without a filter as QDRANT_SCOPE_MISSING", async () => {
        await expect(index().search([], [1, 0, 0], 5)).rejects.toMatchObject({ code: QdrantErrorCode.ScopeMissing })
    })

    it("refuses with QDRANT_UNAVAILABLE when the service is unreachable or silent", async () => {
        await world.infra.qdrant.during(async () => {
            await expect(index().ensure()).rejects.toMatchObject({ code: QdrantErrorCode.Unavailable })
        })
    })
})

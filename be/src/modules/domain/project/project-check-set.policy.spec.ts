import { Test } from "@nestjs/testing"
import { FIXTURE_CHECK_FILES } from "@tests/fixtures/builders/check-set.builder"
import { checkSetOf } from "./project-check-set.policy"

const POLICY = Symbol("project-check-set-policy")
const policy = { checkSetOf }
const build = async (): Promise<typeof policy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    return moduleRef.get<typeof policy>(POLICY)
}

describe("checkSetOf", () => {
    it("reads the catalog and every probe flow of the content as data", async () => {
        const { checkSetOf: parse } = await build()
        const set = parse(FIXTURE_CHECK_FILES)

        expect(set.kinds.app).toEqual(["bf-http-foundation", "bf-data-and-cache", "bf-safe-and-reliable"])
        const app = new Set(set.milestones.filter((m) => set.kinds.app.includes(m.id)).flatMap((m) => m.concepts))
        expect(app.size).toBe(10)
        expect(set.probes.get("owner-only")?.flow.steps.length).toBe(5)
        expect(set.concepts.find((concept) => concept.id === "transactional-outbox")).toMatchObject({
            kind: "behaviour",
            http: true,
            probes: ["outbox-delivery"],
        })
    })

    it("refuses the whole set when a concept names a probe with no file, or a flow breaks the schema", async () => {
        const { checkSetOf: parse } = await build()
        const { "burst.yaml": _burst, ...withoutBurst } = FIXTURE_CHECK_FILES.probes
        expect(() => parse({ ...FIXTURE_CHECK_FILES, probes: withoutBurst })).toThrow("PROJECT_CHECKS_UNAVAILABLE")
        const broken = String(FIXTURE_CHECK_FILES.probes["health.yaml"]).replace("that: status", "that: nonsense")
        expect(() =>
            parse({ ...FIXTURE_CHECK_FILES, probes: { ...FIXTURE_CHECK_FILES.probes, "health.yaml": broken } }),
        ).toThrow("PROJECT_CHECKS_UNAVAILABLE")
    })
})

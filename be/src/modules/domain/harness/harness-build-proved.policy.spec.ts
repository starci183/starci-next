import { Test } from "@nestjs/testing"
import type { HarnessProofRow } from "./harness.contracts"
import { buildProvedOf, isBuildProved } from "./harness-build-proved.policy"
import type { StoredBuild } from "./harness-progress.policy"

const POLICY = Symbol("harness-build-proved-policy")

const policies = { buildProvedOf, isBuildProved }

const build = async (): Promise<typeof policies> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policies }],
    }).compile()
    return moduleRef.get<typeof policies>(POLICY)
}

const BUILD: StoredBuild = {
    id: "agent-cli",
    order: 1,
    title: { vi: "Agent dong lenh", en: "Agent CLI" },
    summary: { vi: "", en: "" },
    keys: [],
    runtime: { dir: "source", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    stages: [
        { id: "s1", order: 1, title: { vi: "Mot", en: "One" }, summary: { vi: "", en: "" }, e2e: ["a"], steps: [] },
        { id: "s2", order: 2, title: { vi: "Hai", en: "Two" }, summary: { vi: "", en: "" }, e2e: ["b"], steps: [] },
    ],
    packPaths: [],
}

const proof = (stage: string, e2e: string, passed: boolean, runId: string, at: string): HarnessProofRow => ({
    buildId: "agent-cli",
    stageId: stage,
    e2eId: e2e,
    passed,
    runId,
    commit: "0123456789abcdef",
    at,
})

describe("buildProvedOf", () => {
    it("makes nothing for a build with an e2e that has no attested passed result", async () => {
        const { buildProvedOf: tell, isBuildProved: proved } = await build()
        const rows = [
            proof("s1", "a", true, "r1", "2026-11-17T01:00:00.000Z"),
            proof("s2", "b", false, "r1", "2026-11-17T01:00:00.000Z"),
        ]

        expect(proved(BUILD, rows)).toBe(false)
        expect(tell("learner", BUILD, rows)).toBeNull()
        expect(tell("learner", BUILD, [])).toBeNull()
    })

    it("tells a proved build with one entry per attested run and words read from the proof only", async () => {
        const { buildProvedOf: tell } = await build()
        const rows = [
            proof("s1", "a", true, "run-1", "2026-11-17T01:00:00.000Z"),
            proof("s2", "b", true, "run-2", "2026-11-17T02:00:00.000Z"),
        ]

        const payload = tell("learner", BUILD, rows)

        expect(payload).toMatchObject({ learnerId: "learner", buildId: "agent-cli" })
        expect(payload?.runs).toEqual([
            { ref: "run-2", at: "2026-11-17T02:00:00.000Z" },
            { ref: "run-1", at: "2026-11-17T01:00:00.000Z" },
        ])
        expect(payload?.slotValues.vi).toEqual({ build: "Agent dong lenh", stages: "2", ci: "#run-2 (0123456)" })
        expect(payload?.slotValues.en["build"]).toBe("Agent CLI")
        expect(payload?.stages.map((stage) => stage.level)).toEqual([2, 2])
    })
})

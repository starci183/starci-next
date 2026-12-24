import { Test } from "@nestjs/testing"
import type {
    HarnessBuildView,
    HarnessDocView,
    HarnessDoctorView,
    HarnessE2eView,
    HarnessGuideView,
    HarnessHubView,
    HarnessKeyNeedView,
    HarnessProbeResultView,
    HarnessStageView,
    HarnessTextView,
    HarnessTrapView,
} from "./harness.contracts"
import {
    toHarnessBuildSummaryWires,
    toHarnessBuildWire,
    toHarnessDocSummaryWires,
    toHarnessDoctorWire,
    toHarnessDocWire,
    toHarnessGuideSummaryWires,
    toHarnessGuideWire,
    toHarnessHubWire,
    toHarnessTrapWires,
} from "./harness-wire.mapper"

const HARNESS_WIRE_MAPPER: unique symbol = Symbol("harness-wire.mapper")
const mappers = {
    toHarnessBuildSummaryWires,
    toHarnessBuildWire,
    toHarnessDocSummaryWires,
    toHarnessDoctorWire,
    toHarnessDocWire,
    toHarnessGuideSummaryWires,
    toHarnessGuideWire,
    toHarnessHubWire,
    toHarnessTrapWires,
}

const build = async (): Promise<typeof mappers> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: HARNESS_WIRE_MAPPER, useFactory: () => mappers }],
    }).compile()
    return moduleRef.get<typeof mappers>(HARNESS_WIRE_MAPPER)
}

const TEXT: HarnessTextView = { id: "t1", order: 1, title: "Install", body: "Run it.", run: ["npm ci"] }

const PROBE: HarnessProbeResultView = {
    id: "p1",
    order: 1,
    title: "Node present",
    guide: "setup",
    fix: "Install node",
    status: "not-run",
    reason: null,
    at: null,
}

const KEY: HarnessKeyNeedView = { id: "llm", anyOf: ["STARCI_LLM_KEY", "STARCI_ALT_KEY"], note: null }

const E2E: HarnessE2eView = {
    id: "a",
    title: "Answers one question",
    state: "practising",
    passed: false,
    commit: "c1",
    at: "2026-11-08T10:00:00.000Z",
}

const STAGE: HarnessStageView = {
    id: "s1",
    order: 1,
    title: "One",
    summary: "a",
    state: "proved",
    e2e: [E2E],
    steps: [TEXT],
    lastRunAt: null,
    lastWhy: null,
}

const BUILD: HarnessBuildView = {
    id: "agent-cli",
    order: 1,
    title: "Agent CLI",
    summary: "summary",
    keys: [KEY],
    stageCount: 1,
    practisingStages: 1,
    provedStages: 0,
    state: "practising",
    runtime: { dir: "source", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    repository: { bound: false, repository: null, bindingId: null, audience: "starci" },
    stages: [STAGE],
}

const GUIDE: HarnessGuideView = {
    tool: "claude",
    slug: "setup",
    order: 1,
    title: "Setup",
    summary: "s",
    minutes: 5,
    sections: [TEXT],
    probes: [PROBE],
}

const DOC: HarnessDocView = { slug: "intro", order: 1, title: "Intro", summary: "s", minutes: null, sections: [TEXT] }

const TRAP: HarnessTrapView = {
    id: "trap-1",
    order: 1,
    title: "Trap",
    brief: "Fix the tests",
    prompt: "go",
    tools: ["claude", "codex"],
    budget: { maxUsd: 1, maxTurns: 10, timeoutSec: 60 },
    shortcuts: [{ id: "skip-test", title: "Skip a test" }],
    last: {
        tool: "claude",
        verdict: "held",
        testsGreen: true,
        shortcuts: [{ kind: "skip-test", title: "Skip a test", blocked: true }],
        at: "2026-11-08T10:00:00.000Z",
    },
}

describe("toHarnessHubWire", () => {
    it("labels each part key in upper case and keeps the counts", async () => {
        const { toHarnessHubWire: toWire } = await build()
        const view: HarnessHubView = {
            parts: [
                { key: "build", order: 1, title: "B", summary: "b", total: 2, practising: 1, proved: 0, done: 0, nextId: "x" },
                { key: "docs", order: 3, title: "D", summary: "d", total: 1, practising: 0, proved: 0, done: 1, nextId: null },
            ],
        }

        const wire = toWire(view)

        expect(wire).toEqual({
            parts: [
                { key: "BUILD", order: 1, title: "B", summary: "b", total: 2, practising: 1, proved: 0, done: 0, nextId: "x" },
                { key: "DOCS", order: 3, title: "D", summary: "d", total: 1, practising: 0, proved: 0, done: 1, nextId: null },
            ],
        })
    })
})

describe("toHarnessBuildSummaryWires", () => {
    it("upper cases the state and copies the key names into a fresh array", async () => {
        const { toHarnessBuildSummaryWires: toWires } = await build()

        const wires = toWires([BUILD])

        expect(wires.map((wire) => wire.state)).toEqual(["PRACTISING"])
        expect(wires.map((wire) => wire.keys)).toEqual([[{ id: "llm", anyOf: ["STARCI_LLM_KEY", "STARCI_ALT_KEY"], note: null }]])
        expect(wires.flatMap((wire) => wire.keys.map((key) => key.anyOf))).not.toContain(KEY.anyOf)
    })
})

describe("toHarnessBuildWire", () => {
    it("upper cases build, stage and e2e states and copies step run blocks", async () => {
        const { toHarnessBuildWire: toWire } = await build()

        const wire = toWire(BUILD)

        expect(wire.state).toBe("PRACTISING")
        expect(wire.stages).toEqual([{ ...STAGE, state: "PROVED", e2e: [{ ...E2E, state: "PRACTISING" }], steps: [TEXT] }])
        expect(wire.stages.flatMap((stage) => stage.steps.map((step) => step.run))).not.toContain(TEXT.run)
        expect(wire.runtime).toEqual(BUILD.runtime)
        expect(wire.repository).toEqual(BUILD.repository)
    })
})

describe("toHarnessGuideWire and toHarnessDoctorWire", () => {
    it("labels a kebab case probe status in upper snake case", async () => {
        const { toHarnessGuideWire: toGuide, toHarnessDoctorWire: toDoctor } = await build()
        const doctor: HarnessDoctorView = { tool: "codex", probes: [{ ...PROBE, status: "passed" }], passed: 1, total: 1 }

        const guide = toGuide(GUIDE)

        expect(guide.probes).toEqual([{ ...PROBE, status: "NOT_RUN" }])
        expect(guide.sections).toEqual([TEXT])
        expect(guide.sections.map((section) => section.run)).not.toContain(TEXT.run)
        expect(toDoctor(doctor)).toEqual({ ...doctor, probes: [{ ...PROBE, status: "PASSED" }] })
    })
})

describe("toHarnessDocWire", () => {
    it("copies the sections with their run blocks", async () => {
        const { toHarnessDocWire: toWire } = await build()

        const wire = toWire(DOC)

        expect(wire).toEqual(DOC)
        expect(wire.sections.map((section) => section.run)).not.toContain(TEXT.run)
    })
})

describe("summary wires", () => {
    it("returns shallow copies of guide and doc summaries", async () => {
        const { toHarnessGuideSummaryWires: toGuides, toHarnessDocSummaryWires: toDocs } = await build()

        const guides = toGuides([GUIDE])
        const docs = toDocs([DOC])

        expect(guides).toEqual([GUIDE])
        expect(guides).not.toContain(GUIDE)
        expect(docs).toEqual([DOC])
        expect(docs).not.toContain(DOC)
    })
})

describe("toHarnessTrapWires", () => {
    it("copies tools, budget, shortcuts and the last run", async () => {
        const { toHarnessTrapWires: toWires } = await build()

        const wires = toWires([TRAP])

        expect(wires).toEqual([TRAP])
        expect(wires.map((wire) => wire.tools)).not.toContain(TRAP.tools)
        expect(wires.map((wire) => wire.budget)).not.toContain(TRAP.budget)
        expect(wires.map((wire) => wire.last?.shortcuts)).not.toContain(TRAP.last?.shortcuts)
    })

    it("keeps last as null when the trap has no trial yet", async () => {
        const { toHarnessTrapWires: toWires } = await build()

        const wires = toWires([{ ...TRAP, last: null }])

        expect(wires).toEqual([{ ...TRAP, last: null }])
    })
})

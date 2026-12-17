import { Test } from "@nestjs/testing"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { labRecordFixture, labRecordWithRungsFixture } from "./course-case-view.policy.spec"
import {
    architectureViewOf,
    caseOrderOf,
    caseRevealedOf,
    caseRunEventIdOf,
    caseRunsOfUpload,
    caseStatusOf,
    casesViewOf,
    hintDecisionOf,
    hintLockedOf,
    hintTextOf,
    lessonViewOf,
    predictionsViewOf,
    unlockedIdsOf,
    type CaseMark,
    type CaseRun,
} from "./course-case.policy"
import { courseLabCheckOf, type CourseLabRecord } from "./course-lab-record.policy"

const CASE_POLICY: unique symbol = Symbol("course.case-policy")

const build = async (): Promise<typeof casesViewOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: CASE_POLICY, useFactory: () => casesViewOf }],
    }).compile()
    return moduleRef.get<typeof casesViewOf>(CASE_POLICY)
}

const checkRecord = (value: unknown): CourseLabRecord => {
    const checked = courseLabCheckOf("saga-compensation", value)
    if (!checked.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
    return checked.record
}

const record = (): CourseLabRecord => checkRecord(labRecordFixture())

const mark = (caseId: string, over: Partial<CaseMark> = {}): CaseMark => ({
    caseId,
    hintsOpened: 0,
    everGreen: false,
    solutionOpened: false,
    predictedOption: null,
    hintOpenedAt: null,
    assisted: false,
    ...over,
})

const green = (...caseIds: Array<string>): Array<CaseMark> =>
    caseIds.map((caseId) => mark(caseId, { everGreen: true }))

const run = (caseId: string, status: CaseRun["status"]): CaseRun => ({
    caseId,
    status,
    ranAt: "2026-11-25T02:00:00.000Z",
    storedAt: "2026-11-25T02:00:01.000Z",
    durationMs: 1200,
    learnerCommit: "a".repeat(40),
    failed:
        status === "green"
            ? null
            : {
                  invariant: "wallet-restored",
                  invariants: ["wallet-restored"],
                  message: "wallet is 3.8m",
                  expected: "5000000",
                  actual: "3800000",
              },
})

const withArchitecture = (over: Record<string, unknown> = {}): CourseLabRecord =>
    checkRecord(
        labRecordWithRungsFixture({
            rungs: [
                { tag: "c0-start", content: "line 1\nline 2\nline 3\nline 4\n" },
                { tag: "c0-naive", content: "// c0\n" },
                { tag: "c1-compensate", content: "// c1\n" },
                { tag: "c2-retry", content: "// c2\n" },
            ],
            architecture: {
                flow: [{ vi: "frontend sends POST /checkout to orders vi", icon: "browser" }],
                requests: [
                    {
                        n: 2,
                        from: "orders",
                        to: "payments",
                        method: "POST",
                        path: "/charges",
                        does: "payments charges vi",
                        undo: { method: "POST", path: "/charges/:orderId/refund" },
                    },
                    {
                        n: 1,
                        from: "orders",
                        to: "notify",
                        method: "POST",
                        path: "/emails",
                        does: { vi: "notify sends email vi", en: "notify sends the email" },
                        undo: null,
                    },
                ],
                tables: { payments: ["wallets", "charges"], orders: ["orders", "checkout_steps"] },
                why: { vi: "No single transaction covers all databases vi." },
                learner: {
                    now: { vi: "calls sequentially vi" },
                    excerpt: { from: 2, to: 3 },
                    marks: [
                        { line: 2, request: 1 },
                        { line: 3, request: 2 },
                    ],
                },
            },
            ...over,
        }),
    )

describe("caseOrderOf and unlockedIdsOf", () => {
    it("orders every happy case, then every unhappy case, as written", () => {
        expect(caseOrderOf(record()).map((each) => [each.caseId, each.kind])).toEqual([
            ["h1", "happy"],
            ["h2", "happy"],
            ["u1", "unhappy"],
            ["u2", "unhappy"],
            ["u3", "unhappy"],
        ])
    })

    it("unlocks the first case, and each case only when the one before it was ever green", () => {
        const order = caseOrderOf(record())

        expect([...unlockedIdsOf(order, [])]).toEqual(["h1"])
        expect([...unlockedIdsOf(order, green("h1"))]).toEqual(["h1", "h2"])
        expect([...unlockedIdsOf(order, green("h1", "h2"))]).toEqual(["h1", "h2", "u1"])
        expect(unlockedIdsOf(order, green("h1")).has("u1")).toBe(false)
    })
})

describe("caseStatusOf", () => {
    it("is locked while locked, open before a first run, then the newest run's outcome", () => {
        expect(caseStatusOf(false, run("h1", "green"))).toBe("locked")
        expect(caseStatusOf(true, undefined)).toBe("open")
        expect(caseStatusOf(true, run("h1", "red"))).toBe("red")
        expect(caseStatusOf(true, run("h1", "error"))).toBe("error")
        expect(caseStatusOf(true, run("h1", "green"))).toBe("green")
    })
})

describe("casesViewOf", () => {
    const order = caseOrderOf(record())

    it("starts on the first happy case with everything after it locked", async () => {
        const viewOf = await build()
        const view = viewOf(order, [], [])

        expect(view.currentCaseId).toBe("h1")
        expect(view.cases.map((each) => each.status)).toEqual(["open", "locked", "locked", "locked", "locked"])
        expect(view.cases.every((each) => !each.everGreen && !each.diffAvailable && each.lastRun === null)).toBe(true)
    })

    it("offers the diff only once a case was green, even when its newest run is red again", () => {
        const view = casesViewOf(order, green("h1"), [run("h1", "red"), run("h2", "red")])

        expect(view.cases[0]).toMatchObject({ caseId: "h1", status: "red", everGreen: true, diffAvailable: true })
        expect(view.cases[1]).toMatchObject({ caseId: "h2", status: "red", everGreen: false, diffAvailable: false })
        expect(casesViewOf(order, green("h1", "h2"), []).cases[1]).toMatchObject({
            everGreen: true,
            diffAvailable: false,
        })
        expect(view.cases[1]?.lastRun?.failed).toEqual({
            invariant: "wallet-restored",
            invariants: ["wallet-restored"],
            message: "wallet is 3.8m",
            expected: "5000000",
            actual: "3800000",
        })
        expect(view.currentCaseId).toBe("h2")
    })

    it("offers the reset only on a case that has a reference", () => {
        const view = casesViewOf(order, green("h1", "h2", "u1", "u2"), [])
        expect(view.cases.map((each) => [each.caseId, each.resetAvailable])).toEqual([
            ["h1", true],
            ["h2", false],
            ["u1", true],
            ["u2", true],
            ["u3", false],
        ])
    })

    it("counts the hints opened and has no current case once every case was green", () => {
        const marks = green("h1", "h2", "u1", "u2", "u3").map((item) =>
            item.caseId === "u1" ? { ...item, hintsOpened: 2 } : item,
        )
        const view = casesViewOf(order, marks, [run("u3", "green")])

        expect(view.currentCaseId).toBeNull()
        expect(view.cases.find((each) => each.caseId === "u1")?.hintsOpened).toBe(2)
        expect(view.cases.find((each) => each.caseId === "u3")).toMatchObject({
            status: "green",
            lastRun: { failed: null },
        })
    })
})

describe("hintDecisionOf and hintTextOf", () => {
    it("opens a level only when the level below is open and answers missing when unavailable", () => {
        expect(hintDecisionOf(0, 1, 3)).toBe("open")
        expect(hintDecisionOf(1, 2, 3)).toBe("open")
        expect(hintDecisionOf(0, 2, 3)).toBe("out-of-order")
        expect(hintDecisionOf(2, 1, 3)).toBe("already-open")
        expect(hintDecisionOf(0, 1, 0)).toBe("missing")
        expect(hintDecisionOf(0, 4, 5)).toBe("missing")
        expect(hintDecisionOf(0, 1.5, 3)).toBe("missing")
    })

    it("answers the asked locale and falls back to Vietnamese when English is missing", () => {
        expect(hintTextOf({ vi: "one vi", en: "one" }, "en")).toBe("one")
        expect(hintTextOf({ vi: "one vi", en: "one" }, "vi")).toBe("one vi")
        expect(hintTextOf({ vi: "three vi" }, "en")).toBe("three vi")
    })
})

describe("lessonViewOf", () => {
    const marks: Array<CaseMark> = [mark("u1", { hintsOpened: 2 })]

    it("releases the text of the opened hint levels only", () => {
        const view = lessonViewOf(record(), "abc123", marks, "vi")
        const u1 = view.unhappy.find((each) => each.id === "u1")

        expect(u1?.hints).toEqual([
            { level: 1, text: "hint 1 vi", unlocked: true },
            { level: 2, text: "hint 2 vi", unlocked: true },
            { level: 3, text: null, unlocked: false },
        ])
        expect(view.unhappy.find((each) => each.id === "u2")?.hints).toEqual([
            { level: 1, text: null, unlocked: false },
        ])
        expect(JSON.stringify(view)).not.toContain("hint 3 vi")
        expect(JSON.stringify(view)).not.toContain("u2 hint 1 vi")
    })

    it("lists chaos labels and gates named terms until every unhappy case is green", () => {
        const withTerms = checkRecord({
            ...labRecordFixture(),
            chaos: [{ id: "STOCK_OUT", label: { vi: "Out of stock vi", en: "Out of stock" } }],
            hook: {
                when: "minute 40",
                asker: { vi: "Team lead vi", en: "The team lead" },
                scene: "**order service** sends request",
                question: "How do you fix it?",
                stuck: "stuck",
                promise: "promise",
            },
            terms: {
                timeout: { vi: "Response wait time vi.", en: "How long to wait." },
                saga: { vi: "Chain of local transactions vi.", named: true },
            },
        })
        const all = withTerms.unhappy.map((each) => each.id)

        const before = lessonViewOf(withTerms, "abc123", [], "vi")
        expect(before.chaos).toEqual([{ id: "STOCK_OUT", label: { vi: "Out of stock vi", en: "Out of stock" } }])
        expect(before.terms).toEqual([
            { term: "timeout", note: { vi: "Response wait time vi.", en: "How long to wait." } },
        ])
        expect(before.hook?.asker).toEqual({ vi: "Team lead vi", en: "The team lead" })
        expect(lessonViewOf(withTerms, "abc123", green(...all), "vi").terms.map((each) => each.term)).toEqual([
            "timeout",
            "saga",
        ])
    })
})

describe("lessonViewOf beforeAfter gating", () => {
    it("gates beforeAfter halves by run state and reveal state", () => {
        const base = record()
        const beforeAfter = {
            before: { steps: ["one", "two"], result: "broken", damage: "money lost" },
            after: { steps: ["three"], result: "ok", gain: "money kept" },
            fix: "add refund step",
            idea: "invert each step",
        }
        const checked = checkRecord({
            ...base,
            unhappy: base.unhappy.map((each) => ({ ...each, beforeAfter })),
        })
        const id = checked.unhappy[0]?.id ?? ""
        const ran = new Set([id])

        expect(lessonViewOf(checked, "abc123", [], "vi").unhappy[0]?.beforeAfter).toBeNull()
        expect(lessonViewOf(checked, "abc123", [], "vi", ran).unhappy[0]?.beforeAfter).toEqual({
            before: beforeAfter.before,
            after: null,
            fix: null,
            idea: null,
        })
        expect(lessonViewOf(checked, "abc123", green(id), "vi", ran).unhappy[0]?.beforeAfter).toEqual(beforeAfter)
        expect(
            lessonViewOf(checked, "abc123", [mark(id, { solutionOpened: true })], "vi", ran).unhappy[0]?.beforeAfter,
        ).toEqual(beforeAfter)
        expect(
            lessonViewOf(checked, "abc123", [mark(id, { hintsOpened: 3 })], "vi", ran).unhappy[0]?.beforeAfter?.after,
        ).toBeNull()
    })
})

describe("lessonViewOf reveal and audit", () => {
    const marks: Array<CaseMark> = [mark("u1", { hintsOpened: 2 })]

    it("keeps a happy case's short after-run block on the server until the case ran", () => {
        const base = record()
        const checked = checkRecord({
            ...base,
            happy: base.happy.map((each) => ({
                ...each,
                beforeAfter: { before: { damage: "order still pending" }, idea: "200 response is not enough" },
            })),
        })
        const id = checked.happy[0]?.id ?? ""

        expect(lessonViewOf(checked, "abc123", [], "vi").happy[0]?.beforeAfter).toBeNull()
        expect(lessonViewOf(checked, "abc123", [], "vi", new Set([id])).happy[0]?.beforeAfter).toEqual({
            before: { steps: [], result: "", damage: "order still pending" },
            after: null,
            fix: null,
            idea: "200 response is not enough",
        })
    })

    it("reveals a case once green or solution opened, and projects stack, grader and audit", () => {
        expect(caseRevealedOf(undefined)).toBe(false)
        expect(caseRevealedOf({ everGreen: true, solutionOpened: false })).toBe(true)
        expect(caseRevealedOf({ everGreen: false, solutionOpened: true })).toBe(true)

        const view = lessonViewOf(record(), "abc123", marks, "en")
        expect(view.unhappy[0]?.hints[0]?.text).toBe("hint 1")
        expect(view.invariants).toEqual([
            { id: "wallet-restored", vi: "wallet back to 5 million vi", en: "wallet back to 5 million" },
            { id: "order-cancelled", vi: "order cancelled vi", en: "order cancelled" },
        ])
        expect(view.grader).toEqual({
            steps: ["order", "payment", "stock"],
            faults: ["fail-before", "lost-response", "crash", "dup"],
        })
        expect(JSON.stringify(view)).not.toContain("npm run grade")

        const audited = checkRecord({
            ...labRecordFixture(),
            audit: {
                checked: "2026-11-28",
                reader: "backend dev ~1 year",
                pages: [{ page: "setup", verdict: "de", note: "Runs immediately." }],
                findings: [{ id: "f1", page: "setup", kind: "lint", quote: "q", why: "w", fix: "f" }],
                cases: [
                    {
                        id: "h1",
                        kind: "happy",
                        title: "Normal order",
                        now: {},
                        thinking: { learns: "l", shift: "s", interview: "i", impact: "low", mechanical: true },
                        verdict: "vap",
                        note: "n",
                    },
                ],
            },
        })
        const { audit } = lessonViewOf(audited, "abc123", [], "vi")
        expect(audit?.findings[0]).toMatchObject({ rank: null, status: "open" })
        expect(audit?.prerequisites).toEqual([])
        expect(lessonViewOf(record(), "abc123", [], "vi").audit).toBeNull()
    })
})

interface UploadCaseUpTo {
    readonly caseId: string
    readonly status: "green" | "red"
}

interface UploadCaseEvent {
    readonly caseId: string
    readonly kind: "happy" | "unhappy"
    readonly status: "green"
    readonly upTo: Array<UploadCaseUpTo>
}

describe("caseRunsOfUpload and caseRunEventIdOf", () => {
    const event = (
        caseId: string,
        kind: "happy" | "unhappy",
        upTo: ReadonlyArray<readonly [string, "green" | "red"]>,
    ): UploadCaseEvent => ({
        caseId,
        kind,
        status: "green",
        upTo: upTo.map(([id, status]) => ({ caseId: id, status })),
    })

    it("answers covered cases in lab order and rejects unknown, duplicate or out-of-order cases", () => {
        const order = caseOrderOf(record())
        const runs = caseRunsOfUpload(
            order,
            event("u1", "unhappy", [
                ["u1", "red"],
                ["h1", "green"],
                ["h2", "red"],
            ]),
        )
        expect(runs).toEqual([
            { caseId: "h1", kind: "happy", status: "green" },
            { caseId: "h2", kind: "happy", status: "red" },
            { caseId: "u1", kind: "unhappy", status: "green" },
        ])
        expect(caseRunsOfUpload(order, event("h2", "happy", [["zz", "green"]]))).toBeNull()
        expect(
            caseRunsOfUpload(
                order,
                event("h2", "happy", [
                    ["h1", "green"],
                    ["h1", "red"],
                ]),
            ),
        ).toBeNull()
        expect(caseRunsOfUpload(order, event("h1", "happy", [["h2", "green"]]))).toBeNull()
    })

    it("derives a stable UUID per upload and case", () => {
        const id = caseRunEventIdOf("0c9a2b1e-9a2c-4b6e-8f1a-2b3c4d5e6f70", "h1")
        expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u)
        expect(caseRunEventIdOf("0c9a2b1e-9a2c-4b6e-8f1a-2b3c4d5e6f70", "h1")).toBe(id)
        expect(caseRunEventIdOf("0c9a2b1e-9a2c-4b6e-8f1a-2b3c4d5e6f70", "h2")).not.toBe(id)
    })
})

describe("architectureViewOf", () => {
    it("is null for a record without architecture and orders requests and tables when present", () => {
        expect(architectureViewOf(record())).toBeNull()

        const view = architectureViewOf(withArchitecture())
        expect(view?.requests.map((each) => `${String(each.n)} ${each.method} ${each.path}`)).toEqual([
            "1 POST /emails",
            "2 POST /charges",
        ])
        expect(view?.requests[0]?.does).toEqual({ vi: "notify sends email vi", en: "notify sends the email" })
        expect(view?.tables).toEqual([
            { serviceId: "orders", tables: ["orders", "checkout_steps"] },
            { serviceId: "payments", tables: ["wallets", "charges"] },
        ])
        expect(view?.files[0]?.excerpt).toEqual({ from: 2, to: 3, code: "line 2\nline 3" })
        expect(JSON.stringify(view)).not.toContain("// c0")
    })

    it("lists several learner files with their roles; only the record's learner file carries code", () => {
        const base = withArchitecture()
        const learner = {
            ...base.architecture?.learner,
            files: [
                { path: "services/orders/src/checkout.ts", role: "orchestrates steps vi" },
                { path: "db/001_outbox.sql", role: { vi: "outbox table vi" }, excerpt: { from: 1, to: 4 }, marks: [] },
            ],
        }
        const view = architectureViewOf(withArchitecture({ architecture: { ...base.architecture, learner } }))

        expect(view?.files[0]).toMatchObject({
            role: { vi: "orchestrates steps vi", en: null },
            excerpt: { from: 2, to: 3, code: "line 2\nline 3" },
        })
        expect(view?.files[1]).toEqual({
            path: "db/001_outbox.sql",
            role: { vi: "outbox table vi", en: null },
            excerpt: { from: 1, to: 4, code: null },
            marks: [],
        })
    })
})

describe("hint gating, assisted and predictions", () => {
    const opened = "2026-11-25T02:00:00.000Z"
    const stored = (storedAt: string): CaseRun => ({ ...run("u1", "red"), storedAt })

    it("locks the next hint level until a run is stored after the newest level opened", () => {
        const one = mark("u1", { hintsOpened: 1, hintOpenedAt: opened })
        expect(hintLockedOf(one, undefined, 3)).toBe(true)
        expect(hintLockedOf(one, stored("2026-11-25T01:59:59.000Z"), 3)).toBe(true)
        expect(hintLockedOf(one, stored("2026-11-25T02:00:01.000Z"), 3)).toBe(false)
        expect(hintLockedOf(undefined, undefined, 3)).toBe(false)
        expect(hintLockedOf(mark("u1", { hintsOpened: 3, hintOpenedAt: opened }), undefined, 3)).toBe(false)
    })

    it("tells the outcome of a prediction only once its open case ran and drops malformed predictions", () => {
        const base = record()
        const [h1, h2] = base.happy
        const predicting = checkRecord({
            ...base,
            happy: [
                {
                    ...h1,
                    predict: {
                        question: "What state is the order in?",
                        options: [
                            { id: "a", text: "confirmed" },
                            { id: "b", text: { vi: "still pending vi", en: "still pending" } },
                        ],
                        answer: "b",
                        why: "Code has not called orders.confirm.",
                    },
                },
                h2,
            ],
        })
        const order = caseOrderOf(predicting)
        expect(predictionsViewOf(order, [], [], "vi").predictions[0]).toMatchObject({
            caseId: "h1",
            revealed: false,
            answer: null,
        })
        const chose = predictionsViewOf(order, [mark("h1", { predictedOption: "a" })], [run("h1", "red")], "en")
            .predictions[0]
        expect(chose).toMatchObject({ chosen: "a", revealed: true, answer: "b" })
        expect(chose?.options[1]?.text).toBe("still pending")

        const bad = checkRecord({
            ...base,
            happy: [
                { ...h1, predict: { question: "q", options: [{ id: "a", text: "x" }, { id: "b", text: "y" }], answer: "z", why: "w" } },
                { ...h2, predict: { question: "q", options: [{ id: "a", text: "x" }, { id: "a", text: "y" }], answer: "a", why: "w" } },
            ],
        })
        expect(caseOrderOf(bad).every((each) => each.predict === undefined)).toBe(true)
    })
})

import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import {
    CourseCaseService,
    CourseLabService,
    type CourseCasesView,
    type CourseCaseTraceView,
    type CourseLessonView,
} from "@modules/domain/course"
import { McpLabService } from "./mcp-lab.service"

const RAN_AT = "2026-12-20T02:00:00.000Z"
/** Planted in every field of the view the learner's AI must never be given. */
const WITHHELD = "WITHHELD-MARKER"
const both = (text: string) => ({ vi: `${text} vi`, en: text })

const VIEW: CourseLessonView = {
    lessonId: "lost-refund",
    version: "v1",
    lab: "shop",
    concept: WITHHELD,
    requires: [WITHHELD],
    allowedTerms: [{ id: "x", term: WITHHELD }],
    terms: [{ term: "timeout", note: both("no answer in time") }],
    stack: {
        language: "typescript",
        runtime: "node@22",
        test: "jest",
        host: "docker",
        services: [{ id: "orders", port: 4001, db: "orders", uses: [], role: both("takes checkout"), icon: null }],
        deps: [],
    },
    learnerFile: "services/orders/src/checkout.ts",
    invariants: [{ id: "wallet-restored", vi: "wallet back vi", en: "wallet back" }],
    happy: [],
    unhappy: [
        {
            id: "u1",
            title: both("out of stock"),
            chaos: [{ key: "STOCK_OUT", value: "1" }],
            invariants: ["wallet-restored"],
            teaches: WITHHELD,
            hints: [
                { level: 1, text: "look at the wallet", unlocked: true },
                { level: 2, text: null, unlocked: false },
            ],
            hasReference: true,
            question: both("who pays?"),
            recap: null,
            focus: null,
            situation: both("the stock is empty"),
            beforeAfter: {
                before: { steps: ["charge"], result: "no order", damage: "money lost" },
                after: null,
                fix: null,
                idea: null,
            },
        },
    ],
    chaos: [],
    grader: { steps: [WITHHELD], faults: [WITHHELD] },
    nestjs: [{ from: WITHHELD, to: WITHHELD }],
    hook: null,
    outcomes: [{ can: both("give the money back"), caseId: "u1" }],
    recall: null,
    closing: null,
    production: [],
    reference: null,
    architecture: null,
    audit: null,
}

const STATE: CourseCasesView = {
    currentCaseId: "u1",
    cases: [
        {
            caseId: "u1",
            kind: "unhappy",
            status: "red",
            everGreen: false,
            hintsOpened: 1,
            solutionOpened: false,
            assisted: false,
            hintLocked: false,
            diffAvailable: false,
            resetAvailable: true,
            lastRun: {
                ranAt: RAN_AT,
                durationMs: 1200,
                learnerCommit: "c1",
                failed: {
                    invariant: "wallet-restored",
                    invariants: ["wallet-restored"],
                    message: "wallet is short",
                    expected: "5000000",
                    actual: "3800000",
                },
            },
        },
    ],
}

const traceAt = (ranAt: string): CourseCaseTraceView => ({
    caseId: "u1",
    ranAt,
    events: [
        { atMs: 12, service: "payments", kind: "response", text: "charged", amount: null, status: 200, failed: true },
    ],
})

const build = async (trace: CourseCaseTraceView | null = null) => {
    const labs = mock<CourseLabService>()
    labs.live.mockResolvedValue(null)
    labs.lessonView.mockResolvedValue(VIEW)
    const cases = mock<CourseCaseService>()
    cases.cases.mockResolvedValue(STATE)
    cases.caseTrace.mockResolvedValue(trace)
    const moduleRef = await Test.createTestingModule({
        providers: [
            McpLabService,
            { provide: CourseLabService, useValue: labs },
            { provide: CourseCaseService, useValue: cases },
        ],
    }).compile()
    return { service: moduleRef.get(McpLabService), labs, cases }
}

describe("McpLabService", () => {
    it("gives the case with the opened hint, the command and where the learner stands", async () => {
        const { service, labs } = await build()

        const lab = await service.lab("learner-1", "lost-refund", "en")

        expect(labs.lessonView).toHaveBeenCalledWith("learner-1", "lost-refund", "en")
        expect(lab?.cases[0]).toMatchObject({
            id: "u1",
            title: "out of stock",
            status: "red",
            command: "starci-relay case run u1",
            hints: [{ level: 1, text: "look at the wallet" }],
            after: null,
        })
        expect(lab?.sections.map((section) => section.id)).toEqual(["opening", "architecture", "invariants", "case-u1"])
    })

    it("never carries the concept, what a case teaches, the grader or the framework map", async () => {
        const { service } = await build()

        const answers = [
            await service.lab("learner-1", "lost-refund", "en"),
            await service.scenarios("learner-1", "lost-refund"),
            await service.invariants("learner-1", "lost-refund"),
            await service.runs("learner-1", "lost-refund"),
        ]

        expect(JSON.stringify(answers)).not.toContain(WITHHELD)
    })

    it("tells why the newest run of a case is red, with the timeline of that run", async () => {
        const { service, cases } = await build(traceAt(RAN_AT))

        const [run] = await service.runs("learner-1", "lost-refund")

        expect(cases.caseTrace).toHaveBeenCalledWith("learner-1", "lost-refund", "u1")
        expect(run).toMatchObject({ scenario: "u1", passed: false, commit: "c1", at: RAN_AT })
        expect(run?.log).toContain("expected: 5000000")
        expect(run?.log).toContain("+12ms payments response: charged (failed)")
    })

    it("leaves out the timeline of an older run", async () => {
        const { service } = await build(traceAt("2026-12-19T02:00:00.000Z"))

        const [run] = await service.runs("learner-1", "lost-refund")

        expect(run?.log).not.toContain("payments")
    })

    it("passes on the refusal of the course gate", async () => {
        const { service, labs } = await build()
        labs.lessonView.mockRejectedValue(new Error("COURSE_PREMIUM_REQUIRED"))

        await expect(service.lab("learner-1", "lost-refund", "vi")).rejects.toThrow("COURSE_PREMIUM_REQUIRED")
    })

    it("has no lab in an app that composes no course capability", async () => {
        const moduleRef = await Test.createTestingModule({ providers: [McpLabService] }).compile()

        await expect(moduleRef.get(McpLabService).has("lost-refund")).resolves.toBe(false)
    })
})

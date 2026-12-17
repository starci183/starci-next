import { Test } from "@nestjs/testing"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import { CASE_RESULT_EVENT } from "@modules/platform/relay-protocol"
import {
    caseResultEventOf,
    caseStatusOf,
    hintOf,
    hintsOpenedOf,
    inspectUrlOf,
    labRunCaseResultOf,
} from "./lab-case.policy"
import { caseOf, labManifestOf, type LabCase, type LabManifest } from "./lab-manifest.policy"
import { scenarioCasesOf } from "./scenario-report.policy"

interface ReportXmlCase {
    readonly name: string
    readonly failure?: string
}

const LEAK_MARKER = "LEAKMARK"
const unhappy = (id: string, ref: string, chaos: string, invariant: string, explain: string, inspect: string): string => `
  - id: ${id}
    title: { vi: "Case ${id}", en: "Case ${id}" }
    chaos: ${chaos}
    invariants: [${invariant}]
    ref: ${ref}
    teaches: "Bai hoc cua ${id}"
    hints:
      - { vi: "Goi y 1 cua ${id}" }
      - { vi: "Goi y 2 cua ${id}" }
      - { vi: "Goi y 3 cua ${id}" }
    mcp: { explain: [${explain}], inspect: [${inspect}] }`
const LADDER_REFS: ReadonlyArray<string> = [
    `c1-${LEAK_MARKER}-compensate-reverse`,
    `c2-${LEAK_MARKER}-retry-undo`,
    `c3-${LEAK_MARKER}-idempotency-key`,
    `c4-${LEAK_MARKER}-durable-log`,
    `c5-${LEAK_MARKER}-ambiguous-check`,
    `c6-${LEAK_MARKER}-idempotent-checkout`,
    `c7-${LEAK_MARKER}-pivot-last`,
]
const UNHAPPY_YAML = [
    unhappy("out-of-stock", String(LADDER_REFS[0]), "{ STOCK_OUT: on }", "money-back", "compensating transaction", "wallet"),
    unhappy("flaky-undo", String(LADDER_REFS[1]), "{ STOCK_OUT: on, NET_FLAKY: on }", "money-back", "exponential backoff", "wallet"),
    unhappy("refund-twice", String(LADDER_REFS[2]), "{ STOCK_OUT: on, DUP_EVENT: on }", "refund-once", "idempotency-key", "wallet"),
    unhappy("crash-mid-checkout", String(LADDER_REFS[3]), '{ CRASH_AT: "after:payments.charge" }', "nothing-pending", "saga log", "checkout-steps"),
    unhappy("timeout-ambiguous", String(LADDER_REFS[4]), "{ LOST_RESPONSE: stock.reserve }", "no-stuck-reservation", "read timeout", "stock"),
    unhappy("double-click", String(LADDER_REFS[5]), "null", "charged-once", "idempotent", "wallet"),
    unhappy("pivot-email", String(LADDER_REFS[6]), "{ STOCK_OUT: on }", "no-email-when-cancelled", "pivot step", "emails"),
].join("")
const manifestYaml = (): string => `
schema: starci-next-labs/lab@2
lab: shop-giay
lessonId: saga-compensation
concept: saga
requires: [transaction-acid, retry, idempotency-key, service-boundary]
stack:
  language: typescript
  runtime: node@22
  test: jest
  services:
    - { id: orders,   port: 4001, db: orders,   role: "nhan don dat hang, chay cac buoc, giu nhat ky cac buoc" }
    - { id: payments, port: 4002, db: payments, uses: [redis], role: "tru tien, hoan tien" }
    - { id: stock,    port: 4003, db: stock,    role: "giu hang, nha hang" }
    - { id: notify,   port: 4004, db: notify,   role: "gui email cho khach (khong go duoc)" }
  deps:
    - { id: postgres, image: "postgres:17", role: "1 instance, moi service 1 database rieng" }
    - { id: redis,    image: "redis:7",     role: "idempotency key cua payments" }
learnerFile: services/orders/src/checkout.ts
test:
  command: npm test
  cases: "npm test -- --cases {ids}"
  report: reports/junit.xml
  timeoutMs: 300000
happy:
  - { id: checkout-in-stock, title: { vi: "Con hang", en: "In stock" }, chaos: null, invariants: [order-confirmed] }
  - { id: checkout-slow-net, title: { vi: "Mang cham", en: "Slow network" }, chaos: { NET_SLOW: on }, invariants: [order-confirmed] }
unhappy:${UNHAPPY_YAML}
ladder:
  base: c0-${LEAK_MARKER}-naive
  refs: [${LADDER_REFS.join(", ")}]
  main: ${String(LADDER_REFS[6])}
grader:
  file: grader/${LEAK_MARKER}.grader.test.ts
  command: npm run test:grader
  matrix: { steps: [order, payment, stock], faults: [fail-before, lost-response, crash, dup] }
mcp:
  inspect:
    - { id: checkout-steps, url: "http://localhost:4001/lab/checkout-steps/{orderId}" }
    - { id: wallet,   url: "http://localhost:4002/wallets/{customerId}" }
    - { id: stock,    url: "http://localhost:4003/items/{sku}" }
    - { id: emails,   url: "http://localhost:4004/emails?orderId={orderId}" }
framework:
  nestjs: { lab: shop-giay-nest-${LEAK_MARKER}, map: [ { from: "services/orders/src/checkout.ts#STEPS", to: "apps/orders/src/saga/steps.ts" } ] }
`
const reportXml = (tests: ReadonlyArray<ReportXmlCase>): string =>
    `<testsuites><testsuite name="saga">${tests
        .map((test) =>
            test.failure === undefined
                ? `<testcase name="${test.name}" time="0.1"/>`
                : `<testcase name="${test.name}" time="0.1"><failure message="${test.failure}">x</failure></testcase>`,
        )
        .join("")}</testsuite></testsuites>`
const WALLET_FAILURE: string =
    "[invariant:money-back] expect(received).toBe(expected)&#10;&#10;Expected: \u001b[32m5000000\u001b[39m&#10;Received: \u001b[31m3800000\u001b[39m"

const MANIFEST = ((): LabManifest => {
    const read = labManifestOf(manifestYaml())
    if (read.kind !== "read") throw new RelayClientError({ code: RelayClientErrorCode.OperationFailed })
    return read.manifest
})()

const caseNamed = (id: string): LabCase => {
    const item = caseOf(MANIFEST, id)
    if (item === undefined) throw new RelayClientError({ code: RelayClientErrorCode.OperationFailed })
    return item
}

const REPORT = reportXml([
    { name: "[case:checkout-in-stock] confirms the order" },
    { name: "[case:out-of-stock] [invariant:money-back] gives the money back", failure: WALLET_FAILURE },
])

describe("caseStatusOf", () => {
    const tests = scenarioCasesOf(REPORT)

    it("reads a red case's invariant and Jest's expected and received values, without colour codes", () => {
        expect(caseStatusOf(tests, "out-of-stock")).toMatchObject({
            state: "red",
            failing: ["gives the money back"],
            invariant: "money-back",
            expected: "5000000",
            actual: "3800000",
        })
    })

    it("lists every invariant the failing tests named, once each and in report order, not only the first", () => {
        const many = scenarioCasesOf(
            reportXml([
                { name: "[case:out-of-stock] [invariant:checkout-rejected] answers 409", failure: "boom" },
                { name: "[case:out-of-stock] [invariant:wallet-untouched] wallet is back", failure: "boom" },
                { name: "[case:out-of-stock] [invariant:order-cancelled] order is cancelled" },
                { name: "[case:out-of-stock] [invariant:refund-before-cancel] refund first", failure: "[invariant:refund-before-cancel] late" },
            ]),
        )
        const status = caseStatusOf(many, "out-of-stock")
        expect(status.invariant).toBe("checkout-rejected")
        expect(status.invariants).toEqual(["checkout-rejected", "wallet-untouched", "refund-before-cancel"])
    })

    it("tells a green case from one the report does not name", () => {
        expect(caseStatusOf(tests, "checkout-in-stock")).toMatchObject({
            state: "green",
            invariant: null,
            message: null,
        })
        expect(caseStatusOf(tests, "flaky-undo").state).toBe("not-run")
    })
})

describe("hintOf", () => {
    const item = caseNamed("out-of-stock")

    it("opens levels strictly in order, shows an open level again without counting it, and counts the levels opened", () => {
        expect(hintOf(item, 2, {})).toEqual({ kind: "locked", next: 1 })
        const first = hintOf(item, 1, {})
        expect(first).toEqual({
            kind: "unlocked",
            level: 1,
            text: "Goi y 1 cua out-of-stock",
            ledger: { "out-of-stock": 1 },
        })
        expect(hintOf(item, 1, { "out-of-stock": 1 })).toMatchObject({ kind: "already", level: 1 })
        expect(hintOf(item, 4, {})).toEqual({ kind: "out-of-range" })
        expect(hintOf(caseNamed("checkout-in-stock"), 1, {})).toEqual({ kind: "no-hints" })
        expect(hintsOpenedOf({ "out-of-stock": 2, "flaky-undo": 1 })).toBe(3)
    })
})

describe("inspectUrlOf", () => {
    it("fills only a declared view, with id-shaped values, URL-encoded", () => {
        expect(inspectUrlOf(MANIFEST, "wallet", { customerId: "c-minh" })).toEqual({
            kind: "url",
            url: "http://localhost:4002/wallets/c-minh",
        })
        expect(inspectUrlOf(MANIFEST, "secrets", {})).toEqual({ kind: "unknown-view" })
        expect(inspectUrlOf(MANIFEST, "wallet", {})).toEqual({
            kind: "bad-params",
            missing: ["customerId"],
            invalid: [],
        })
        expect(inspectUrlOf(MANIFEST, "wallet", { customerId: "../../admin" })).toEqual({
            kind: "bad-params",
            missing: [],
            invalid: ["customerId"],
        })
    })
})

describe("caseResultEventOf", () => {
    it("builds a case.result the protocol accepts, with the failure and every case the run covered", () => {
        const tests = scenarioCasesOf(REPORT)
        const event = caseResultEventOf(MANIFEST, caseNamed("out-of-stock"), {
            ranAt: "2026-11-25T08:00:00.000Z",
            durationMs: 1234.4,
            learnerCommit: null,
            statuses: ["checkout-in-stock", "checkout-slow-net", "out-of-stock"].map((id) => caseStatusOf(tests, id)),
        })

        expect(CASE_RESULT_EVENT.parse(event)).toEqual(event)
        expect(event).toMatchObject({
            status: "red",
            durationMs: 1234,
            chaos: { STOCK_OUT: "on" },
            upTo: [
                { caseId: "checkout-in-stock", status: "green" },
                { caseId: "checkout-slow-net", status: "error" },
                { caseId: "out-of-stock", status: "red" },
            ],
            failed: { invariant: "money-back", expected: "5000000", actual: "3800000" },
        })
    })
})

describe("labRunCaseResultOf", () => {
    const FACTS = { ranAt: "2026-11-25T08:00:00.000Z", durationMs: 4000, learnerCommit: "a".repeat(40) }

    it("turns a whole-lab run into the run of the last case it reports, so a fresh boot on buggy code shows red again", () => {
        const event = labRunCaseResultOf(MANIFEST, FACTS, REPORT)
        if (event === null) throw new RelayClientError({ code: RelayClientErrorCode.OperationFailed })

        expect(CASE_RESULT_EVENT.parse(event)).toEqual(event)
        expect(event).toMatchObject({
            caseId: "out-of-stock",
            kind: "unhappy",
            status: "red",
            learnerCommit: "a".repeat(40),
        })
        expect(event.upTo).toEqual([
            { caseId: "checkout-in-stock", status: "green" },
            { caseId: "out-of-stock", status: "red" },
        ])
    })

    it("leaves out a case the report does not name instead of calling it an error", () => {
        const event = labRunCaseResultOf(MANIFEST, FACTS, REPORT)

        expect(event?.upTo.map((entry) => entry.caseId)).not.toContain("checkout-slow-net")
    })

    it("sends nothing for a report that names no case", () => {
        expect(labRunCaseResultOf(MANIFEST, FACTS, reportXml([{ name: "a test with no case tag" }]))).toBeNull()
    })
})

const SPEC_MODULE: unique symbol = Symbol("spec.module")

beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ providers: [{ provide: SPEC_MODULE, useValue: true }] }).compile()
    expect(moduleRef.get(SPEC_MODULE)).toBe(true)
})

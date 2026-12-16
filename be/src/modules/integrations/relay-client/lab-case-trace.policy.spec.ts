import { Test } from "@nestjs/testing"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import { CASE_TRACE_EVENT } from "@modules/platform/relay-protocol"
import { caseTraceEventOf } from "./lab-case-trace.policy"
import { caseOf, labManifestOf, type LabCase, type LabManifest } from "./lab-manifest.policy"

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

const MANIFEST = ((): LabManifest => {
    const read = labManifestOf(manifestYaml())
    if (read.kind !== "read") throw new RelayClientError({ code: RelayClientErrorCode.OperationFailed })
    return read.manifest
})()

const ITEM = ((): LabCase => {
    const item = caseOf(MANIFEST, "out-of-stock")
    if (item === undefined) throw new RelayClientError({ code: RelayClientErrorCode.OperationFailed })
    return item
})()

const RAN_AT = "2026-11-28T08:00:00.000Z"

const fileOf = (events: ReadonlyArray<unknown>, caseId = "out-of-stock"): string => JSON.stringify({ caseId, events })

const LINE = { at_ms: 12, service: "orders", kind: "request", text: "payments.charge: POST /charges", amount: 1_200_000 }

describe("caseTraceEventOf", () => {
    it("turns the lab's file into the protocol's event, the lab's at_ms as atMs and every optional field only when it is there", () => {
        const event = caseTraceEventOf(
            MANIFEST,
            ITEM,
            RAN_AT,
            fileOf([LINE, { at_ms: 126, service: "check", kind: "db", text: "wallet sai", failed: true, status: 0 }]),
        )

        expect(event).toEqual({
            type: "case.trace",
            lessonId: "saga-compensation",
            caseId: "out-of-stock",
            ranAt: RAN_AT,
            events: [
                { atMs: 12, service: "orders", kind: "request", text: "payments.charge: POST /charges", amount: 1_200_000 },
                { atMs: 126, service: "check", kind: "db", text: "wallet sai", status: 0, failed: true },
            ],
        })
        expect(CASE_TRACE_EVENT.safeParse(event).success).toBe(true)
    })

    it("sends nothing when there is no file, it is not JSON, it names another case or it holds no timeline", () => {
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, null)).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, "{ not json")).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, fileOf([LINE], "flaky-undo"))).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, JSON.stringify({ caseId: "out-of-stock" }))).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, fileOf([]))).toBeNull()
    })

    it("drops a line the protocol would refuse and keeps the rest, writing a service name as a slug", () => {
        const event = caseTraceEventOf(
            MANIFEST,
            ITEM,
            RAN_AT,
            fileOf([
                { ...LINE, kind: "log" },
                { ...LINE, text: "   " },
                { ...LINE, at_ms: -1, text: "starts before the scenario" },
                { ...LINE, service: "Orders 2", amount: 1.5, status: 1000, text: "kept without a bad amount or status" },
                "not an object",
            ]),
        )

        expect(event?.events).toEqual([
            { atMs: 0, service: "orders", kind: "request", text: "starts before the scenario", amount: 1_200_000 },
            { atMs: 12, service: "orders-2", kind: "request", text: "kept without a bad amount or status" },
        ])
    })

    it("cuts a text at the protocol's bound and a long timeline to a hundred lines, keeping its start and its end", () => {
        const many = Array.from({ length: 150 }, (_unused, index) => ({ ...LINE, at_ms: index, text: `line ${String(index)}` }))

        const event = caseTraceEventOf(MANIFEST, ITEM, RAN_AT, fileOf([{ ...LINE, text: "x".repeat(300) }, ...many]))

        expect(event?.events).toHaveLength(100)
        expect(event?.events[0]?.text).toHaveLength(200)
        expect(event?.events.at(-1)?.text).toBe("line 149")
        expect(CASE_TRACE_EVENT.safeParse(event).success).toBe(true)
    })
})

const SPEC_MODULE: unique symbol = Symbol("spec.module")

beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ providers: [{ provide: SPEC_MODULE, useValue: true }] }).compile()
    expect(moduleRef.get(SPEC_MODULE)).toBe(true)
})

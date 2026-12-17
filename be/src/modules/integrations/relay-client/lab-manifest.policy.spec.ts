import { Test } from "@nestjs/testing"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import {
    caseOf,
    casesCommandOf,
    casesOf,
    casesThroughOf,
    courseOf,
    labManifestOf,
    rungsOf,
    type LabManifest,
} from "./lab-manifest.policy"

interface ManifestYamlOverrides {
    readonly testCases?: string
    readonly inspectUrl?: string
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
const LADDER_BASE: string = `c0-${LEAK_MARKER}-naive`
const UNHAPPY_YAML = [
    unhappy("out-of-stock", String(LADDER_REFS[0]), "{ STOCK_OUT: on }", "money-back", "compensating transaction", "wallet"),
    unhappy("flaky-undo", String(LADDER_REFS[1]), "{ STOCK_OUT: on, NET_FLAKY: on }", "money-back", "exponential backoff", "wallet"),
    unhappy("refund-twice", String(LADDER_REFS[2]), "{ STOCK_OUT: on, DUP_EVENT: on }", "refund-once", "idempotency-key", "wallet"),
    unhappy("crash-mid-checkout", String(LADDER_REFS[3]), '{ CRASH_AT: "after:payments.charge" }', "nothing-pending", "saga log", "checkout-steps"),
    unhappy("timeout-ambiguous", String(LADDER_REFS[4]), "{ LOST_RESPONSE: stock.reserve }", "no-stuck-reservation", "read timeout", "stock"),
    unhappy("double-click", String(LADDER_REFS[5]), "null", "charged-once", "idempotent", "wallet"),
    unhappy("pivot-email", String(LADDER_REFS[6]), "{ STOCK_OUT: on }", "no-email-when-cancelled", "pivot step", "emails"),
].join("")
const manifestYaml = (overrides: ManifestYamlOverrides = {}): string => `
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
  cases: "${overrides.testCases ?? "npm test -- --cases {ids}"}"
  report: reports/junit.xml
  timeoutMs: 300000
happy:
  - { id: checkout-in-stock, title: { vi: "Con hang", en: "In stock" }, chaos: null, invariants: [order-confirmed] }
  - { id: checkout-slow-net, title: { vi: "Mang cham", en: "Slow network" }, chaos: { NET_SLOW: on }, invariants: [order-confirmed] }
unhappy:${UNHAPPY_YAML}
ladder:
  base: ${LADDER_BASE}
  refs: [${LADDER_REFS.join(", ")}]
  main: ${String(LADDER_REFS[6])}
grader:
  file: grader/${LEAK_MARKER}.grader.test.ts
  command: npm run test:grader
  matrix: { steps: [order, payment, stock], faults: [fail-before, lost-response, crash, dup] }
mcp:
  inspect:
    - { id: checkout-steps, url: "http://localhost:4001/lab/checkout-steps/{orderId}" }
    - { id: wallet,   url: "${overrides.inspectUrl ?? "http://localhost:4002/wallets/{customerId}"}" }
    - { id: stock,    url: "http://localhost:4003/items/{sku}" }
    - { id: emails,   url: "http://localhost:4004/emails?orderId={orderId}" }
framework:
  nestjs: { lab: shop-giay-nest-${LEAK_MARKER}, map: [ { from: "services/orders/src/checkout.ts#STEPS", to: "apps/orders/src/saga/steps.ts" } ] }
`

const readOf = (text: string): LabManifest => {
    const read = labManifestOf(text)
    if (read.kind !== "read") throw new RelayClientError({ code: RelayClientErrorCode.OperationFailed })
    return read.manifest
}

const problemsOf = (text: string): ReadonlyArray<string> => {
    const read = labManifestOf(text)
    return read.kind === "invalid" ? read.problems : []
}

describe("labManifestOf (lab@2)", () => {
    it("reads the Saga manifest of the spec whole: 2 happy then 7 unhappy cases, the course defaulting to the lab", () => {
        const manifest = readOf(manifestYaml())

        expect(casesOf(manifest).map((item) => `${item.kind}:${item.id}`)).toEqual([
            "happy:checkout-in-stock",
            "happy:checkout-slow-net",
            "unhappy:out-of-stock",
            "unhappy:flaky-undo",
            "unhappy:refund-twice",
            "unhappy:crash-mid-checkout",
            "unhappy:timeout-ambiguous",
            "unhappy:double-click",
            "unhappy:pivot-email",
        ])
        expect(manifest.stack.services.map((service) => service.port)).toEqual([4001, 4002, 4003, 4004])
        expect(courseOf(manifest)).toBe("shop-giay")
    })

    it("refuses another schema, which is how a lab@1 file is told apart, with one plain problem", () => {
        expect(problemsOf(manifestYaml().replace("lab@2", "lab@1"))).toEqual([
            "schema is starci-next-labs/lab@1; this relay reads starci-next-labs/lab@2 only",
        ])
        expect(problemsOf("schema: [")).toHaveLength(1)
    })

    it("refuses an inspect url off loopback, a case with two hints and a ladder out of the cases' order, all at once", () => {
        const ladderSwapped = manifestYaml().replace(
            `refs: [${LADDER_REFS.join(", ")}]`,
            `refs: [${[LADDER_REFS[1], LADDER_REFS[0], ...LADDER_REFS.slice(2)].join(", ")}]`,
        )
        expect(problemsOf(ladderSwapped).join("\n")).toContain(
            "ladder.refs must list the normal cases' fix, then the unhappy cases' refs in the same order",
        )

        expect(
            problemsOf(manifestYaml({ inspectUrl: "http://example.com/wallets/{customerId}" })).join("\n"),
        ).toContain("mcp.inspect.1.url")
        const twoHints = manifestYaml().replace('      - { vi: "Goi y 3 cua out-of-stock" }\n', "")
        expect(problemsOf(twoHints).join("\n")).toContain("unhappy.0.hints")
    })

    it("refuses a ladder ref a shell or git would read as more than a name, and a cases command without {ids}", () => {
        expect(problemsOf(manifestYaml().replace(`base: ${LADDER_BASE}`, "base: c0..main")).join("\n")).toContain(
            "ladder.base",
        )
        expect(problemsOf(manifestYaml().replace(`base: ${LADDER_BASE}`, "base: c0;rm")).join("\n")).toContain(
            "ladder.base",
        )
        expect(problemsOf(manifestYaml({ testCases: "npm test" })).join("\n")).toContain("test.cases")
    })
})

describe("the cases of a manifest", () => {
    const manifest = readOf(manifestYaml())

    it("runs a case with every case before it, and fills the cases command with their ids", () => {
        const cases = casesThroughOf(manifest, "out-of-stock")

        expect(cases.map((item) => item.id)).toEqual(["checkout-in-stock", "checkout-slow-net", "out-of-stock"])
        expect(casesCommandOf(manifest, cases)).toBe(
            "npm test -- --cases checkout-in-stock,checkout-slow-net,out-of-stock",
        )
        expect(casesThroughOf(manifest, "nope")).toEqual([])
        expect(caseOf(manifest, "nope")).toBeUndefined()
    })

    it("spans a case's reference diff from the rung before its fix to its own rung; a happy case has none", () => {
        expect(rungsOf(manifest, "out-of-stock")).toEqual({ from: LADDER_BASE, to: LADDER_REFS[0] })
        expect(rungsOf(manifest, "flaky-undo")).toEqual({ from: LADDER_REFS[0], to: LADDER_REFS[1] })
        expect(rungsOf(manifest, "checkout-in-stock")).toBeUndefined()
    })

    it("reads a starter that breaks the normal cases: they span base to their shared fix, the first unhappy case starts from it", () => {
        const naive = "c0-fix-naive"
        const text = manifestYaml()
            .replace(`refs: [${LADDER_REFS.join(", ")}]`, `refs: [${[naive, ...LADDER_REFS].join(", ")}]`)
            .replaceAll("invariants: [order-confirmed] }\n", `invariants: [order-confirmed], ref: ${naive} }\n`)
        const broken = readOf(text)

        expect(rungsOf(broken, "checkout-in-stock")).toEqual({ from: LADDER_BASE, to: naive })
        expect(rungsOf(broken, "checkout-slow-net")).toEqual({ from: LADDER_BASE, to: naive })
        expect(rungsOf(broken, "out-of-stock")).toEqual({ from: naive, to: LADDER_REFS[0] })
        expect(problemsOf(text.replace(`refs: [${naive}, `, "refs: ["))).toEqual([
            expect.stringContaining("ladder.refs must list the normal cases' fix"),
        ])
    })
})

const SPEC_MODULE: unique symbol = Symbol("spec.module")

beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ providers: [{ provide: SPEC_MODULE, useValue: true }] }).compile()
    expect(moduleRef.get(SPEC_MODULE)).toBe(true)
})

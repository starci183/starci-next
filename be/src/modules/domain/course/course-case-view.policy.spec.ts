import { createHash } from "node:crypto"
import { Test } from "@nestjs/testing"

/** One file fixture with its path, SHA-256 digest and text. */
export interface LabFileFixture {
    /** Path of the file inside the lab, relative to the lab root. */
    readonly path: string
    /** Hex SHA-256 digest of the file text, as the files record stores it. */
    readonly sha256: string
    /** Full text of the file as the lab cut it. */
    readonly text: string
}

const happyFixture = (): Array<Record<string, unknown>> => [
    {
        id: "h1",
        title: { vi: "vi: checkout", en: "checkout" },
        chaos: {},
        invariants: ["order-cancelled"],
        ref: "c0-naive",
        hasReference: true,
        hints: [{ vi: "h1 hint 1 vi" }],
        focus: { file: "services/orders/src/checkout.ts", lines: [41, 45] },
    },
    { id: "h2", title: { vi: "vi: slow net", en: "slow net" }, chaos: { NET_SLOW: true }, invariants: [] },
]

const unhappyFixture = (): Array<Record<string, unknown>> => [
    {
        id: "u1",
        title: { vi: "vi: out of stock", en: "out of stock" },
        chaos: { STOCK_OUT: 1 },
        invariants: ["wallet-restored", "order-cancelled"],
        teaches: "compensating transaction",
        hints: [
            { vi: "hint 1 vi", en: "hint 1" },
            { vi: "hint 2 vi", en: "hint 2" },
            { vi: "hint 3 vi" },
        ],
        hasReference: true,
        focus: { file: "services/orders/src/checkout.ts", lines: [15, 22] },
    },
    {
        id: "u2",
        title: { vi: "vi: flaky undo", en: "flaky undo" },
        chaos: { STOCK_OUT: 1, NET_FLAKY: "undo" },
        invariants: ["wallet-restored"],
        teaches: "retry",
        hints: [{ vi: "u2 hint 1 vi", en: "u2 hint 1" }],
        hasReference: true,
    },
    {
        id: "u3",
        title: { vi: "vi: double click", en: "double click" },
        chaos: {},
        invariants: [],
        teaches: "idempotency-key",
        hints: [],
        hasReference: false,
    },
]

/**
 * A lab@2 record the specs of the course capability share: two happy cases (the first broken by the starter and fixed by `c0-naive`, with a
 * hint and its focus lines) and three unhappy ones, the third without a reference step.
 */
export const labRecordFixture = (): Record<string, unknown> => ({
    schema: "starci-next-seed-standard/essentials-lab@2",
    lessonId: "saga-compensation",
    lab: "shop-giay",
    concept: "saga",
    requires: ["transaction-acid", "retry"],
    allowedTerms: [{ id: "saga", term: "saga" }],
    stack: {
        language: "typescript",
        runtime: "node@22",
        test: "jest",
        services: [
            { id: "orders", port: 4001, db: "orders", role: { vi: "takes checkout vi" } },
            { id: "payments", port: 4002, db: "payments", uses: ["redis"], role: { vi: "charges vi", en: "charges" } },
        ],
        deps: [{ id: "postgres", image: "postgres:17", role: { vi: "one instance vi" } }],
    },
    learnerFile: "services/orders/src/checkout.ts",
    invariants: {
        "wallet-restored": { vi: "wallet back to 5 million vi", en: "wallet back to 5 million" },
        "order-cancelled": { vi: "order cancelled vi", en: "order cancelled" },
    },
    happy: happyFixture(),
    unhappy: unhappyFixture(),
    grader: {
        file: "grader/matrix.spec.ts",
        command: "npm run grade",
        matrix: { steps: ["order", "payment", "stock"], faults: ["fail-before", "lost-response", "crash", "dup"] },
    },
    framework: {
        nestjs: { map: [{ from: "services/orders/src/checkout.ts#STEPS", to: "apps/orders/src/saga/steps.ts" }] },
    },
})

/** The shared fixture with its ladder (server-only): base c0-start, h1 fixed by c0-naive, u1 by c1, u2 by c2; u3 has no reference step. */
export const labRecordWithRungsFixture = (over: Record<string, unknown> = {}): Record<string, unknown> => {
    const record = labRecordFixture()
    const [u1, u2, u3] = unhappyFixture()
    return {
        ...record,
        unhappy: [{ ...u1, ref: "c1-compensate" }, { ...u2, ref: "c2-retry" }, u3],
        rungs: [
            { tag: "c0-start", content: "// c0-start\n" },
            { tag: "c0-naive", content: "// c0\n" },
            { tag: "c1-compensate", content: "// c1\n" },
            { tag: "c2-retry", content: "// c2\n" },
        ],
        ...over,
    }
}

/** A course record the specs of the catalog share: one course of two lessons on a three-node system, as the seed standard writes it. */
export const courseRecordFixture = (): Record<string, unknown> => ({
    schema: "starci-next-seed-standard/essentials-course@1",
    id: "shop-giay",
    status: "draft",
    author: "ai-placeholder",
    title: { vi: "vi: Your shoe shop", en: "Your shoe shop" },
    summary: { vi: "vi: One shoe shop that grows.", en: "One shoe shop that grows." },
    lab: { name: "shop-giay" },
    system: {
        nodes: [
            { id: "orders", service: "orders", label: { vi: "vi: Orders", en: "Orders" }, role: { vi: "vi: takes the checkout", en: "takes the checkout" } },
            { id: "payments", service: "payments", label: { vi: "vi: Payments", en: "Payments" }, role: { vi: "vi: charges", en: "charges" } },
            { id: "stock", service: "stock", label: { vi: "vi: Stock", en: "Stock" }, role: { vi: "vi: reserves items", en: "reserves items" } },
        ],
        edges: [
            { from: "orders", to: "payments" },
            { from: "orders", to: "stock" },
        ],
    },
    lessons: [
        { id: "saga-compensation", node: "orders", concept: "saga", terms: ["saga", "compensation"] },
        { id: "idempotency-key", node: "payments", concept: "idempotency-key", terms: ["idempotency key"] },
    ],
})

/** One file of a cut with the SHA-256 of its text, as the files record writes it. */
export const labFileFixture = (path: string, text: string): LabFileFixture => ({
    path,
    sha256: createHash("sha256").update(text, "utf8").digest("hex"),
    text,
})

/**
 * A lab files record the specs share (server-only): the c0 checkout, the NestJS version, the hidden grader under `grader/` and the twelve
 * cells of the matrix of the lab fixture (3 steps by 4 faults).
 */
export const labFilesRecordFixture = (): Record<string, unknown> => ({
    lessonId: "saga-compensation",
    base: "c0-naive",
    test: { command: "npm test", cases: "npm test -- --case {ids}", report: "reports/junit.xml", timeoutMs: 900000 },
    grader: {
        command: "npm run grader",
        into: "grader/",
        cells: ["order", "payment", "stock"].flatMap((step) =>
            ["fail-before", "lost-response", "crash", "dup"].map((fault) => ({ id: `${step}-${fault}`, step, fault })),
        ),
    },
    source: [
        labFileFixture("docker-compose.yml", "name: shop-giay\n"),
        labFileFixture("package.json", "{}\n"),
        labFileFixture("services/orders/src/checkout.ts", "// c0\n"),
    ],
    framework: { nestjs: [labFileFixture("apps/orders/src/saga/steps.ts", "// nest\n")] },
    hidden: [
        labFileFixture("grader/jest.config.js", "module.exports = {}\n"),
        labFileFixture("grader/matrix.test.ts", "// SECRET-GRADER\n"),
    ],
})

/**
 * A concept graph record (set `essentials-concept-graph`, key `essentials`) the specs share: two clusters (the first without English) and three
 * bubbles in teaching order: one with a lesson no live course holds, Saga with its lesson, and one with no lesson yet.
 */
export const conceptGraphRecordFixture = (): Record<string, unknown> => ({
    schema: "starci-next-seed-standard/essentials-concept-graph-set@1",
    clusters: [
        { id: "foundations", vi: "Foundations vi" },
        { id: "consistency", vi: "Consistency vi", en: "Consistency" },
    ],
    nodes: [
        {
            id: "request-lifecycle",
            term: "Request lifecycle",
            vi: "A request flows through the system vi",
            kind: "concept",
            cluster: "foundations",
            whereItLives: "service",
            oneLine: "Know which boxes a request passes through.",
            requires: [],
            keywords: ["HTTP"],
            lesson: "checkout-request-lifecycle",
        },
        {
            id: "saga",
            term: "Saga",
            vi: "Saga",
            kind: "pattern",
            cluster: "consistency",
            whereItLives: "service",
            oneLine: "Compensate step by step when a later step fails.",
            requires: ["request-lifecycle"],
            keywords: [],
            lesson: "saga-compensation",
        },
        {
            id: "two-phase-commit",
            term: "Two-phase commit",
            vi: "Two-phase commit vi",
            kind: "trade-off",
            cluster: "consistency",
            whereItLives: "db",
            oneLine: "Lock every party before committing together.",
            requires: ["request-lifecycle", "saga"],
            keywords: [],
            lesson: null,
        },
    ],
})

const COURSE_FIXTURES: unique symbol = Symbol("course.fixtures")

describe("course fixtures", () => {
    it("builds valid fixture objects for specs", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [{ provide: COURSE_FIXTURES, useFactory: () => labRecordFixture }],
        }).compile()
        const buildLab = moduleRef.get<typeof labRecordFixture>(COURSE_FIXTURES)
        expect(buildLab().lessonId).toBe("saga-compensation")
        expect(courseRecordFixture().id).toBe("shop-giay")
        expect(labFilesRecordFixture().lessonId).toBe("saga-compensation")
        expect(conceptGraphRecordFixture().schema).toBe("starci-next-seed-standard/essentials-concept-graph-set@1")
    })
})

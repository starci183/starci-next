import { createHash } from "node:crypto"
import { builder } from "@starci/jest-preset"

/** One test result entry of the grade fixture. */
export interface GradeFixtureTest {
    readonly id: string
    readonly passed: boolean
    readonly durationMs: number
    readonly message: string
}

/** The canonical grading result fixture shared by the relay and learner CLI specs. */
export interface GradeFixture {
    readonly submissionId: string
    readonly nonce: string
    readonly commit: string
    readonly tests: readonly [GradeFixtureTest, GradeFixtureTest]
}

/** One archive source reference inside a lab manifest fixture. */
export interface LabManifestArchiveFixture {
    readonly url: string
    readonly sha256: string
    readonly commit: string
}

/** The test runner block of a lab manifest fixture. */
export interface LabManifestTestFixture {
    readonly command: string
    readonly scenario: string
    readonly report: string
    readonly timeoutMs: number
    readonly install: string
}

/** One chaos switch entry of a lab manifest fixture. */
export interface LabManifestChaosFixture {
    readonly id: string
    readonly on: string
    readonly off: string
}

/** One hidden grader file entry of a lab manifest fixture. */
export interface LabManifestHiddenFileFixture {
    readonly path: string
    readonly sha256: string
    readonly content: string
}

/** The grading section of a lab manifest fixture. */
export interface LabManifestGradeFixture {
    readonly submissionId: string
    readonly nonce: string
    readonly command: string
    readonly seedOrder: ReadonlyArray<string>
    readonly commit: string
    readonly report: string
    readonly files: ReadonlyArray<LabManifestHiddenFileFixture>
}

/** The `lab` section of a grade manifest fixture. */
export interface LabManifestFixture {
    readonly courseId: string
    readonly lessonId: string
    readonly source: LabManifestArchiveFixture
    readonly solution: LabManifestArchiveFixture
    readonly dir: string
    readonly compose: string
    readonly project: string
    readonly services: ReadonlyArray<string>
    readonly test: LabManifestTestFixture
    readonly files: ReadonlyArray<string>
    readonly chaos: ReadonlyArray<LabManifestChaosFixture>
    readonly chaosOn: ReadonlyArray<string>
    readonly action: "grade"
    readonly grade: LabManifestGradeFixture
}

/**
 * The one grading result both halves of the lab relay are proved against: the learner CLI signs `GRADE_FIXTURE_CANONICAL` and the relay
 * verifies the canonical JSON it builds from the same facts. Written out by hand, not built by either implementation, so a change to
 * one side's key order, spacing or fields breaks its spec instead of passing silently.
 */
export const GRADE_FIXTURE: GradeFixture = {
    submissionId: "7a1b2c3d-1111-4222-8333-444455556666",
    nonce: "a".repeat(64),
    commit: "b".repeat(40),
    tests: [
        { id: "h-order-total", passed: true, durationMs: 12, message: "" },
        {
            id: "h-stock-never-negative",
            passed: false,
            durationMs: 40,
            message: 'expected "0", got -1: negative stock',
        },
    ],
}

/** The key-sorted canonical JSON of `{submissionId, nonce, commit, tests: [{id, passed, durationMs, message}]}` for the fixture. */
export const GRADE_FIXTURE_CANONICAL: string =
    `{"commit":"${"b".repeat(40)}","nonce":"${"a".repeat(64)}","submissionId":"7a1b2c3d-1111-4222-8333-444455556666",` +
    '"tests":[{"durationMs":12,"id":"h-order-total","message":"","passed":true},' +
    String.raw`{"durationMs":40,"id":"h-stock-never-negative","message":"expected \"0\", got -1: negative stock","passed":false}]}`

/** The text of the one hidden file of the manifest fixture. */
export const LAB_HIDDEN_TEXT = "test('[scenario:h-b] hidden', () => {})"

/**
 * The `lab` section of a grade manifest as it travels, written out by hand: the relay's signed payload must equal it and the learner CLI
 * must read it whole, so a name one side changes (a key, a nesting, a route) breaks that side's spec instead of the lab at run time.
 */
export const LAB_MANIFEST_FIXTURE: LabManifestFixture = {
    courseId: "shop",
    lessonId: "oversell",
    source: { url: "/api/relay/courses/shop/oversell/bugs.tgz", sha256: "c".repeat(64), commit: "d".repeat(40) },
    solution: { url: "/api/relay/courses/shop/oversell/solution.tgz", sha256: "e".repeat(64), commit: "d".repeat(40) },
    dir: "app",
    compose: "docker-compose.yml",
    project: "starci-shop-oversell",
    services: ["api", "db"],
    test: {
        command: "npm test",
        scenario: "npm test -- --scenario {id}",
        report: "reports/junit.xml",
        timeoutMs: 120_000,
        install: "npm ci --ignore-scripts",
    },
    files: ["src/order.ts"],
    chaos: [
        { id: "slow-db", on: "node chaos.js slow-db on", off: "node chaos.js slow-db off" },
        { id: "no-retry", on: "node chaos.js no-retry on", off: "node chaos.js no-retry off" },
    ],
    chaosOn: ["slow-db"],
    action: "grade",
    grade: {
        submissionId: "7a1b2c3d-1111-4222-8333-444455556666",
        nonce: "a".repeat(64),
        command: "npm run grade",
        seedOrder: ["h-b", "h-a"],
        commit: "b".repeat(40),
        report: "reports/grader.xml",
        files: [
            {
                path: "grader/order.spec.ts",
                sha256: createHash("sha256").update(LAB_HIDDEN_TEXT, "utf8").digest("hex"),
                content: Buffer.from(LAB_HIDDEN_TEXT, "utf8").toString("base64"),
            },
        ],
    },
}

/** A lab submission row as `relay_lab_submissions` stores it (the fields of the relay's submission entity). */
export interface LabSubmissionRowFixture {
    id: string
    learnerId: string
    courseId: string
    lessonId: string
    nonce: string
    seedOrder: Array<string>
    commitSha: string | null
    status: string
    tests: Array<Record<string, unknown>> | null
    passed: boolean
    rejectReason: string | null
    hintsOpened: number
    timeSpentMs: number
    designDoc: Array<string>
    deviceId: string
    createdAt: Date
    gradedAt: Date | null
}

/** A graded, passing lab submission row as `relay_lab_submissions` stores it; a case overrides the fields it is about. */
export const labSubmissionRow: (overrides?: Partial<LabSubmissionRowFixture>) => LabSubmissionRowFixture =
    builder<LabSubmissionRowFixture>({
        id: "s1",
        learnerId: "learner-1",
        courseId: "c1",
        lessonId: "l1",
        nonce: "n1",
        seedOrder: [],
        commitSha: "abc",
        status: "graded",
        tests: null,
        passed: true,
        rejectReason: null,
        hintsOpened: 2,
        timeSpentMs: 60_000,
        designDoc: [],
        deviceId: "d1",
        createdAt: new Date("2026-11-08T10:00:00.000Z"),
        gradedAt: null,
    })

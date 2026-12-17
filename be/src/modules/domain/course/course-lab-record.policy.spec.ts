import { Test } from "@nestjs/testing"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { labRecordFixture } from "./course-case-view.policy.spec"
import {
    COURSE_LAB_LABEL_LENGTH,
    courseIdValid,
    courseLabCheckOf,
    courseLabHashOf,
    courseLabVersionOf,
    type CourseLabRecord,
} from "./course-lab-record.policy"

const LAB_RECORD_POLICY: unique symbol = Symbol("course.lab-record-policy")

const build = async (): Promise<typeof courseLabCheckOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: LAB_RECORD_POLICY, useFactory: () => courseLabCheckOf }],
    }).compile()
    return moduleRef.get<typeof courseLabCheckOf>(LAB_RECORD_POLICY)
}

const recordOf = (value: unknown = labRecordFixture()): CourseLabRecord => {
    const checked = courseLabCheckOf("saga-compensation", value)
    if (!checked.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
    return checked.record
}

const sampleAudit = () => ({
    checked: "2026-11-28",
    reader: "backend dev ~1 year, no distributed transaction experience",
    prerequisites: ["REST API", "single-database transaction"],
    pages: [{ page: "intro", verdict: "vap", note: "Interview question arrives before service map." }],
    findings: [
        {
            id: "intro-1",
            page: "intro",
            kind: "bien-tap",
            quote: "How would you compensate?",
            why: "Term appears before explanation.",
            fix: "Describe the action in plain words first.",
            rank: 1,
            status: "fixed",
        },
    ],
    cases: [
        {
            id: "u1",
            kind: "unhappy",
            title: "Out of stock after charging",
            now: { situation: "Charged, then stock is empty.", conditions: ["Money refunded"], hints: ["Think reverse step"] },
            expected: [
                {
                    file: "services/orders/src/checkout.ts",
                    diff: "-  return fail()\n+  await refund(order)",
                    what: "Refund when stock fails because money was charged.",
                },
            ],
            thinking: {
                learns: "Every completed step needs a compensating step.",
                shift: "From single DB rollback to cross-service compensation.",
                interview: "Explain why 2PC is avoided.",
                impact: "high",
                mechanical: false,
            },
            verdict: "de",
            note: "Clear to read.",
        },
    ],
})

describe("courseLabCheckOf", () => {
    it("accepts a lab@2 record and keeps the fields the standard adds", async () => {
        const check = await build()
        const checked = check("saga-compensation", { ...labRecordFixture(), extra: { kept: true } })
        expect(checked.ok).toBe(true)
        if (!checked.ok) return

        expect(checked.record.lessonId).toBe("saga-compensation")
        expect(checked.record.happy.map((each) => each.id)).toEqual(["h1", "h2"])
        expect(checked.record.unhappy.map((each) => each.id)).toEqual(["u1", "u2", "u3"])
        expect(checked.record.stack.services[0]?.uses).toEqual([])
        expect(checked.record).toMatchObject({ extra: { kept: true } })
    })

    it("accepts a lab with no framework version", () => {
        const { framework: _framework, ...withoutFramework } = labRecordFixture()

        expect(recordOf(withoutFramework).framework).toBeUndefined()
    })

    it("accepts the StarCi standard reference with its variants, stack and libs, and refuses one pinned to a branch", () => {
        const reference = {
            repo: "starci-next/essential-saga",
            commit: "0123456789abcdef0123456789abcdef01234567",
            lang: "typescript",
            url: "https://github.com/starci-next/essential-saga/tree/0123456789abcdef0123456789abcdef01234567/typescript",
            checked: "2026-11-28",
            command: "starci-relay ref saga-compensation --lang typescript",
            note: { vi: "Same Saga lesson vi.", en: "The same Saga lesson, to the StarCi standard." },
            variants: [
                { lang: "typescript", label: "TypeScript - NestJS", status: "ready", folder: "typescript" },
                { lang: "go", label: "Go", status: "soon", folder: "go" },
            ],
            stack: ["typescript", "nestjs", "postgresql"],
            libs: ["@nestjs/core", "pg"],
        }

        expect(
            recordOf({ ...labRecordFixture(), reference }).reference?.variants.map((each) => each.status),
        ).toEqual(["ready", "soon"])
        expect(
            courseLabCheckOf("saga-compensation", { ...labRecordFixture(), reference: { ...reference, commit: "main" } }),
        ).toEqual({
            ok: false,
            refusal: "COURSE_LAB_RECORD_INVALID",
        })
    })

    it("accepts the read-through audit with its cases and drops malformed audits without refusing the lesson", () => {
        const audit = sampleAudit()
        const read = recordOf({ ...labRecordFixture(), audit }).audit
        expect(read?.findings.map((each) => each.status)).toEqual(["fixed"])
        expect(read?.cases?.map((each) => each.thinking.impact)).toEqual(["high"])
        expect(recordOf(labRecordFixture()).audit).toBeUndefined()

        const malformed = [
            { ...audit, pages: [{ page: "intro", verdict: "kho", note: "x" }] },
            { ...audit, cases: [{ ...audit.cases[0], thinking: { ...audit.cases[0]?.thinking, impact: "huge" } }] },
            { ...audit, findings: [...audit.findings, ...audit.findings] },
        ]
        for (const each of malformed) {
            const check = courseLabCheckOf("saga-compensation", { ...labRecordFixture(), audit: each })
            expect(check.ok).toBe(true)
            expect(check.ok ? check.record.audit : "refused").toBeUndefined()
        }
    })
})

describe("courseLabCheckOf beforeAfter", () => {
    it("keeps a case's before-and-after block, and drops a malformed one from its case alone", () => {
        const fixture = recordOf()
        const beforeAfter = {
            before: { steps: ["**orders** calls `POST /charges`"], result: "Charged", damage: "Money lost" },
            after: { steps: ["**orders** calls `POST /refunds`"], result: "Refunded", gain: "Money kept" },
            fix: "Add refund step when stock fails",
            idea: "Every step has an inverse",
        }
        const [first, ...others] = fixture.unhappy
        const kept = recordOf({ ...fixture, unhappy: [{ ...first, beforeAfter }, ...others] })
        expect(kept.unhappy[0]?.beforeAfter).toEqual(beforeAfter)

        const broken = { ...beforeAfter, after: { steps: [], result: "x", gain: "y" } }
        const check = courseLabCheckOf("saga-compensation", {
            ...fixture,
            happy: fixture.happy.map((each) => ({ ...each, beforeAfter: { idea: 1 } })),
            unhappy: [{ ...first, beforeAfter: broken }, { ...others[0], beforeAfter }, ...others.slice(1)],
        })
        expect(check.ok).toBe(true)
        const read = check.ok ? check.record : null
        expect(read?.happy.map((each) => each.beforeAfter)).toEqual(fixture.happy.map(() => undefined))
        expect(read?.unhappy[0]?.beforeAfter).toBeUndefined()
        expect(read?.unhappy[1]?.beforeAfter).toEqual(beforeAfter)
    })
})

describe("courseLabCheckOf refusals", () => {
    it("refuses a key that is not the lesson id, never renaming it", () => {
        expect(courseLabCheckOf("other-lesson", labRecordFixture())).toEqual({
            ok: false,
            refusal: "COURSE_LAB_KEY_MISMATCH",
        })
    })

    it("refuses a record of another schema, with no happy case, or with a bad shape", () => {
        const refused = (value: unknown): void => {
            expect(courseLabCheckOf("saga-compensation", value)).toEqual({
                ok: false,
                refusal: "COURSE_LAB_RECORD_INVALID",
            })
        }
        refused({ ...labRecordFixture(), schema: "starci-next-seed-standard/essentials-lab@1" })
        refused({ ...labRecordFixture(), happy: [] })
        refused({ ...labRecordFixture(), learnerFile: "" })
        refused({ ...labRecordFixture(), lessonId: "Saga Compensation" })
        refused("not a record")
        refused(null)
    })

    it("refuses a case with more than three hints", () => {
        const base = recordOf()
        const [first, ...rest] = base.unhappy
        const value = {
            ...base,
            unhappy: [{ ...first, hints: [{ vi: "1" }, { vi: "2" }, { vi: "3" }, { vi: "4" }] }, ...rest],
        }
        expect(courseLabCheckOf("saga-compensation", value)).toMatchObject({ ok: false })
    })

    it("refuses duplicate case ids across the two lists and an invariant the record does not declare", () => {
        const base = recordOf()
        const [h1, h2] = base.happy
        expect(
            courseLabCheckOf("saga-compensation", { ...base, happy: [h1, { ...h2, id: "u1" }] }),
        ).toMatchObject({ ok: false })

        const [u1, u2, u3] = base.unhappy
        expect(
            courseLabCheckOf("saga-compensation", {
                ...base,
                unhappy: [u1, u2, { ...u3, invariants: ["never-declared"] }],
            }),
        ).toMatchObject({ ok: false })
    })
})

describe("courseLabHashOf", () => {
    it("is the same for the same content in any key order and changes with the content", () => {
        const record = recordOf()
        const reordered = recordOf(Object.fromEntries(Object.entries(labRecordFixture()).reverse()))
        const changed = recordOf({ ...labRecordFixture(), learnerFile: "services/orders/src/other.ts" })

        expect(courseLabHashOf(record)).toMatch(/^[0-9a-f]{64}$/u)
        expect(courseLabHashOf(reordered)).toBe(courseLabHashOf(record))
        expect(courseLabHashOf(changed)).not.toBe(courseLabHashOf(record))
    })

    it("labels a version with the head of the hash", () => {
        const hash = courseLabHashOf(recordOf())

        expect(courseLabVersionOf(hash)).toBe(hash.slice(0, COURSE_LAB_LABEL_LENGTH))
    })
})

describe("courseIdValid", () => {
    it("accepts a lowercase slug only", () => {
        expect(courseIdValid("saga-compensation")).toBe(true)
        expect(courseIdValid("Saga")).toBe(false)
        expect(courseIdValid("-saga")).toBe(false)
        expect(courseIdValid("a".repeat(101))).toBe(false)
    })
})

describe("the chaos labels of a lab record", () => {
    const labels = [
        { id: "STOCK_OUT", label: { vi: "Out of stock vi", en: "Out of stock" } },
        { id: "NET_SLOW", label: { vi: "Slow network vi", en: "Slow network" } },
    ]

    it("are optional: a record cut before the lab declared them is still a record", () => {
        expect(recordOf().chaos).toBeUndefined()
    })

    it("are accepted and kept when the lab declares them", () => {
        expect(recordOf({ ...labRecordFixture(), chaos: labels }).chaos).toEqual(labels)
    })

    it("refuse a label with no English words, a missing id or a switch declared twice", () => {
        const refused = (chaos: unknown): void => {
            expect(courseLabCheckOf("saga-compensation", { ...labRecordFixture(), chaos })).toEqual({
                ok: false,
                refusal: "COURSE_LAB_RECORD_INVALID",
            })
        }

        refused([{ id: "STOCK_OUT", label: { vi: "Out of stock vi" } }])
        refused([{ label: { vi: "a", en: "a" } }])
        refused([...labels, labels[0]])
    })
})

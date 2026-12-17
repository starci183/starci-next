import { createHash } from "node:crypto"
import { Test } from "@nestjs/testing"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { lessonViewOf } from "./course-case.policy"
import { courseLabCheckOf, type CourseLabRecord } from "./course-lab-record.policy"
import { labRecordFixture, labRecordWithRungsFixture as withRungs } from "./course-case-view.policy.spec"
import { diffDecisionOf, rungFileOf, rungOfSpan, rungSpanOf, type CourseRungSpan } from "./course-rung.policy"

const RUNG_POLICY: unique symbol = Symbol("course.rung-policy")

const build = async (): Promise<typeof rungSpanOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: RUNG_POLICY, useFactory: () => rungSpanOf }],
    }).compile()
    return moduleRef.get<typeof rungSpanOf>(RUNG_POLICY)
}

const recordOf = (value: Record<string, unknown>): CourseLabRecord => {
    const checked = courseLabCheckOf("saga-compensation", value)
    if (!checked.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
    return checked.record
}

const spanOf = (record: CourseLabRecord, caseId: string): CourseRungSpan => {
    const read = rungSpanOf(record, caseId)
    if (read.kind !== "span") throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
    return read.span
}

describe("course rung record check", () => {
    it("accepts a record whose cases' refs are rungs past the base", () => {
        expect(courseLabCheckOf("saga-compensation", withRungs()).ok).toBe(true)
    })

    it("refuses a ref (unhappy or happy) missing from the rungs, a ref that is the base, and a tag written twice", () => {
        const record = recordOf(withRungs())
        const [u1, u2, u3] = record.unhappy
        const [h1] = record.happy
        for (const bad of [
            { unhappy: [{ ...u1, ref: "c9-nowhere" }, u2, u3] },
            { unhappy: [{ ...u1, ref: "c0-start" }, u2, u3] },
            { happy: [{ ...h1, ref: "c0-start" }] },
            { happy: [{ ...h1, ref: "c9-nowhere" }] },
            { rungs: [...(record.rungs ?? []), { tag: "c1-compensate", content: "" }] },
        ]) {
            expect(courseLabCheckOf("saga-compensation", { ...record, ...bad })).toEqual({
                ok: false,
                refusal: "COURSE_LAB_RECORD_INVALID",
            })
        }
    })

    it("still accepts a record cut before the rungs", () => {
        expect(courseLabCheckOf("saga-compensation", labRecordFixture()).ok).toBe(true)
    })
})

describe("rungSpanOf", () => {
    it("spans the base and the first fix for the first unhappy case, then each fix and the one before it", async () => {
        const readSpan = await build()
        const record = recordOf(withRungs())
        expect(readSpan(record, "u1")).toEqual({
            kind: "span",
            span: {
                previous: { tag: "c0-naive", content: "// c0\n" },
                reference: { tag: "c1-compensate", content: "// c1\n" },
            },
        })
        expect(spanOf(record, "u2").previous.tag).toBe("c1-compensate")
        expect(spanOf(record, "u2").reference.tag).toBe("c2-retry")
    })

    it("spans the starter and its fix for a happy case the starter breaks (c0-start to c0-naive)", () => {
        expect(spanOf(recordOf(withRungs()), "h1")).toEqual({
            previous: { tag: "c0-start", content: "// c0-start\n" },
            reference: { tag: "c0-naive", content: "// c0\n" },
        })
    })

    it("has no rung for a happy case the starter does not break, a case without a reference step, or a record without rungs; no case for an unknown id", () => {
        const record = recordOf(withRungs())
        expect(rungSpanOf(record, "h2")).toEqual({ kind: "no-rung" })
        expect(rungSpanOf(record, "u3")).toEqual({ kind: "no-rung" })
        expect(rungSpanOf(recordOf(labRecordFixture()), "u1")).toEqual({ kind: "no-rung" })
        expect(rungSpanOf(record, "nope")).toEqual({ kind: "no-case" })
    })
})

describe("diffDecisionOf", () => {
    const span = spanOf(recordOf(withRungs()), "u2")

    it("serves the case's own two rungs once the case is recorded green", () => {
        expect(diffDecisionOf(span, "c1-compensate", true)).toBe("serve")
        expect(diffDecisionOf(span, "c2-retry", true)).toBe("serve")
    })

    it("locks them before the server holds the green mark", () => {
        expect(diffDecisionOf(span, "c2-retry", false)).toBe("locked")
        expect(diffDecisionOf(span, "c1-compensate", false)).toBe("locked")
    })

    it("never serves another rung under the case's name, green or not", () => {
        const first = spanOf(recordOf(withRungs()), "u1")
        expect(diffDecisionOf(first, "c2-retry", true)).toBe("not-found")
        expect(diffDecisionOf(span, "c0-naive", true)).toBe("not-found")
    })
})

describe("rungFileOf", () => {
    it("serves one file named rung:<tag> at the learner file's path with the hash of its bytes", () => {
        const record = recordOf(withRungs())
        const span = spanOf(record, "u1")
        expect(rungFileOf(record, rungOfSpan(span, "c1-compensate"))).toEqual({
            kind: "rung:c1-compensate",
            tag: "c1-compensate",
            path: "services/orders/src/checkout.ts",
            content: "// c1\n",
            sha256: createHash("sha256").update("// c1\n", "utf8").digest("hex"),
        })
        expect(rungOfSpan(span, "c0-naive").tag).toBe("c0-naive")
    })
})

describe("the web view of a lab with rungs", () => {
    it("never carries a rung's text or a case's ref", () => {
        const text = JSON.stringify(lessonViewOf(recordOf(withRungs()), "v1", [], "vi"))
        for (const secret of ["// c1", "// c2", "c1-compensate", "c2-retry", "c0-naive"]) {
            expect(text).not.toContain(secret)
        }
    })
})

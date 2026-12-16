import { Test } from "@nestjs/testing"
import { CourseError, CourseErrorCode } from "./errors/course.error"
import { courseRecordFixture } from "./course-case-view.policy.spec"
import {
    courseRecordCheckOf,
    courseRecordHashOf,
    courseRecordVersionOf,
    type CourseRecord,
} from "./course-record.policy"

const KEY = "shop-giay"
const RECORD_POLICY: unique symbol = Symbol("course.record-policy")

const build = async (): Promise<typeof courseRecordCheckOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: RECORD_POLICY, useFactory: () => courseRecordCheckOf }],
    }).compile()
    return moduleRef.get<typeof courseRecordCheckOf>(RECORD_POLICY)
}

const recordOf = (value: unknown = courseRecordFixture()): CourseRecord => {
    const checked = courseRecordCheckOf(KEY, value)
    if (!checked.ok) throw new CourseError({ code: CourseErrorCode.PayloadInvalid })
    return checked.record
}

describe("courseRecordCheckOf", () => {
    it("accepts a course record and keeps the fields the standard adds", async () => {
        const check = await build()
        const checked = check(KEY, { ...courseRecordFixture(), extra: { kept: true } })
        expect(checked.ok).toBe(true)
        if (!checked.ok) return

        expect(checked.record.id).toBe(KEY)
        expect(checked.record.lessons.map((each) => each.id)).toEqual(["saga-compensation", "idempotency-key"])
        expect(checked.record.system.nodes).toHaveLength(3)
        expect(checked.record).toMatchObject({ extra: { kept: true } })
    })

    it("accepts a system node that stands for no service (a database the lesson draws)", () => {
        const base = recordOf()
        const first = base.system.nodes[0]
        if (first === undefined) return
        const { service: _service, ...database } = first
        const value = {
            ...base,
            system: { ...base.system, nodes: [...base.system.nodes, { ...database, id: "postgres" }] },
        }

        expect(recordOf(value).system.nodes.at(-1)?.service).toBeUndefined()
    })

    it("keeps a valid order and description, and reads a malformed one as absent instead of refusing the record", () => {
        const good = recordOf({
            ...courseRecordFixture(),
            order: 3,
            description: { vi: "One sentence vi.", en: "One sentence." },
        })
        expect(good.order).toBe(3)
        expect(good.description).toEqual({ vi: "One sentence vi.", en: "One sentence." })

        const odd = recordOf({ ...courseRecordFixture(), order: "first", description: { vi: "" } })
        expect(odd.order).toBeUndefined()
        expect(odd.description).toBeUndefined()
    })

    it("refuses a key that is not the course id, never renaming it", () => {
        expect(courseRecordCheckOf("other-course", courseRecordFixture())).toEqual({
            ok: false,
            refusal: "COURSE_KEY_MISMATCH",
        })
    })

    it("refuses a record that is not shaped like a course", () => {
        const { lessons: _lessons, ...withoutLessons } = courseRecordFixture()

        for (const value of [
            null,
            { id: KEY },
            withoutLessons,
            { ...courseRecordFixture(), title: { vi: "vi only" } },
            { ...courseRecordFixture(), schema: "starci-next-seed-standard/essentials-course@9" },
            { ...courseRecordFixture(), id: "Not A Slug" },
        ]) {
            expect(courseRecordCheckOf(KEY, value)).toEqual({ ok: false, refusal: "COURSE_RECORD_INVALID" })
        }
    })

    it("refuses an edge or a lesson that names a node the system does not have, and repeated ids", () => {
        const base = recordOf()
        const [firstNode] = base.system.nodes
        const [firstLesson, secondLesson] = base.lessons
        if (firstNode === undefined || firstLesson === undefined || secondLesson === undefined) return

        for (const value of [
            { ...base, system: { ...base.system, edges: [{ from: "orders", to: "ghost" }] } },
            { ...base, lessons: [{ ...firstLesson, node: "ghost" }] },
            { ...base, lessons: [firstLesson, { ...secondLesson, id: "saga-compensation" }] },
            { ...base, system: { ...base.system, nodes: [firstNode, firstNode] } },
        ]) {
            expect(courseRecordCheckOf(KEY, value)).toEqual({ ok: false, refusal: "COURSE_RECORD_INVALID" })
        }
    })
})

describe("courseRecordHashOf", () => {
    it("is the same for the same content in any key order and differs when the content does", () => {
        const reordered = recordOf(Object.fromEntries(Object.entries(courseRecordFixture()).reverse()))

        expect(courseRecordHashOf(reordered)).toBe(courseRecordHashOf(recordOf()))
        expect(courseRecordHashOf(recordOf({ ...courseRecordFixture(), status: "published" }))).not.toBe(
            courseRecordHashOf(recordOf()),
        )
    })

    it("labels a version with the head of the hash", () => {
        const hash = courseRecordHashOf(recordOf())

        expect(hash).toMatch(/^[0-9a-f]{64}$/u)
        expect(courseRecordVersionOf(hash)).toBe(hash.slice(0, 12))
    })
})

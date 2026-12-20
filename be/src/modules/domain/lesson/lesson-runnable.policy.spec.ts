import { Test } from "@nestjs/testing"

import { lessonRunnableUploadOf } from "./lesson-runnable.policy"

const POLICY: unique symbol = Symbol("domain.lesson.runnable-policy")
const policies = { lessonRunnableUploadOf }

const build = async (): Promise<typeof policies> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policies }],
    }).compile()
    return moduleRef.get<typeof policies>(POLICY)
}

const ESSENTIAL = { opener: [], invariants: [], scenarios: [], challenges: [] }
const GZIP_MAGIC = Buffer.from([0x1f, 0x8b])

describe("lessonRunnableUploadOf", () => {
    let subject: typeof policies

    beforeEach(async () => {
        subject = await build()
    })

    it("stores the Essentials definition as JSON and the source and bug tarballs", () => {
        const upload = subject.lessonRunnableUploadOf({
            lessonId: "outbox",
            version: "c0ffee",
            essential: ESSENTIAL,
            sourceCode: [{ path: "a.ts", content: "a" }],
            bugsCode: [{ path: "b.ts", content: "b" }],
        })

        expect(upload).toMatchObject({ lessonId: "outbox", version: "c0ffee" })
        expect(Buffer.from(upload?.essential ?? new Uint8Array()).toString("utf8")).toBe(JSON.stringify(ESSENTIAL))
        expect(Buffer.from(upload?.source ?? new Uint8Array()).subarray(0, 2)).toEqual(GZIP_MAGIC)
        expect(Buffer.from(upload?.bugs ?? new Uint8Array())).not.toEqual(Buffer.from(upload?.source ?? new Uint8Array()))
    })

    it("stores no tarball for a lesson that ships no source or bug pack", () => {
        expect(subject.lessonRunnableUploadOf({ lessonId: "outbox", version: "v", essential: ESSENTIAL })).toMatchObject({
            source: null,
            bugs: null,
        })
    })

    it("announces nothing for a lesson with no Essentials definition", () => {
        expect(subject.lessonRunnableUploadOf({ lessonId: "concept", version: "v", essential: undefined })).toBeNull()
    })
})

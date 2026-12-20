import { Test } from "@nestjs/testing"

import { harnessPackUploadOf, type HarnessPackRow } from "./harness-pack.policy"

const POLICY: unique symbol = Symbol("domain.harness.pack-policy")
const policies = { harnessPackUploadOf }

const build = async (): Promise<typeof policies> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policies }],
    }).compile()
    return moduleRef.get<typeof policies>(POLICY)
}

const row = (overrides: Partial<HarnessPackRow>): HarnessPackRow => ({
    kind: "build",
    key: "todo-api",
    hash: "h1",
    content: { id: "todo-api", stages: [] },
    version: "c0ffee",
    pack: Buffer.from("tarball"),
    ...overrides,
})

describe("harnessPackUploadOf", () => {
    let subject: typeof policies

    beforeEach(async () => {
        subject = await build()
    })

    it("stores a build's tarball and its build record as JSON", () => {
        const upload = subject.harnessPackUploadOf(row({}))

        expect(upload).toMatchObject({ kind: "build", key: "todo-api", version: "c0ffee", pack: Buffer.from("tarball") })
        expect(Buffer.from(upload?.build ?? new Uint8Array()).toString("utf8")).toBe(JSON.stringify({ id: "todo-api", stages: [] }))
    })

    it.each(["doctor-pack", "trap"] as const)("stores a %s with no build record", (kind) => {
        expect(subject.harnessPackUploadOf(row({ kind }))).toEqual(expect.objectContaining({ kind, build: null }))
    })

    it.each(["guide", "doc", "probe"] as const)("announces no %s, which ships no tarball", (kind) => {
        expect(subject.harnessPackUploadOf(row({ kind }))).toBeNull()
    })

    it("announces no item whose tarball is not stored", () => {
        expect(subject.harnessPackUploadOf(row({ pack: null }))).toBeNull()
    })
})

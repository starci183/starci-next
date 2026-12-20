import { Test } from "@nestjs/testing"

import { isFreeEssentialPart } from "./relay-lesson-access.policy"

const POLICY: unique symbol = Symbol("domain.relay.lesson-access-policy")
const policies = { isFreeEssentialPart }

const build = async (): Promise<typeof policies> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policies }],
    }).compile()
    return moduleRef.get<typeof policies>(POLICY)
}

describe("isFreeEssentialPart", () => {
    let subject: typeof policies

    beforeEach(async () => {
        subject = await build()
    })

    it("opens the Essence part to every learner", () => {
        expect(subject.isFreeEssentialPart("1-essential")).toBe(true)
    })

    it.each(["2-source", "3-scenarios", "4-apply", "5-patterns"] as const)("keeps %s for Premium", (part) => {
        expect(subject.isFreeEssentialPart(part)).toBe(false)
    })
})

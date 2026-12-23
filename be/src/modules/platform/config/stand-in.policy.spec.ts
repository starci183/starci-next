import { Test } from "@nestjs/testing"
import { filledStateOf, isStandIn } from "./stand-in.policy"

const KEYS = ["OUTSIDE_ID", "OUTSIDE_SECRET"]

const POLICY = Symbol("stand-in-policy")
const policy = { filledStateOf, isStandIn }

const build = async () => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    const subject = moduleRef.get<typeof policy>(POLICY)
    return {
        isStandIn: subject.isStandIn,
        stateOf: (values: Readonly<Record<string, string>>) => subject.filledStateOf(KEYS, (key) => values[key]),
    }
}

describe("the stand-in policy", () => {
    it("tells a stand-in from a real and an undeclared value", async () => {
        const subject = await build()
        expect(
            ["smtp.placeholder.invalid", "GOCSPX-Placeholder-1", "smtp.example.test", undefined].map(subject.isStandIn),
        ).toEqual([true, true, false, false])
    })

    it("is off while no key is declared and while every key is a stand-in", async () => {
        const { stateOf } = await build()
        expect(stateOf({})).toEqual({ state: "off" })
        expect(stateOf({ OUTSIDE_ID: "placeholder-1", OUTSIDE_SECRET: "placeholder-2" })).toEqual({ state: "off" })
    })

    it("is on once every key is real", async () => {
        const { stateOf } = await build()
        expect(stateOf({ OUTSIDE_ID: "id", OUTSIDE_SECRET: "secret" })).toEqual({ state: "on" })
    })

    it("names the key a half-filled set still needs", async () => {
        const { stateOf } = await build()
        expect(stateOf({ OUTSIDE_ID: "id" })).toEqual({ state: "missing", key: "OUTSIDE_SECRET" })
        expect(stateOf({ OUTSIDE_ID: "id", OUTSIDE_SECRET: "placeholder-2" })).toEqual({
            state: "stand-in",
            key: "OUTSIDE_SECRET",
        })
        expect(stateOf({ OUTSIDE_ID: "placeholder-1", OUTSIDE_SECRET: "secret" })).toEqual({
            state: "stand-in",
            key: "OUTSIDE_ID",
        })
    })
})

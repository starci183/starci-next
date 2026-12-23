import { Test } from "@nestjs/testing"
import { EnvSource } from "./env-source.config"
import { ConfigErrorCode } from "./errors/config.error"
import { filledStateOf, isFilled, isPlaceholder, isStandIn, placeholderKeys } from "./stand-in.policy"

const KEYS = ["OUTSIDE_ID", "OUTSIDE_SECRET"]

const POLICY = Symbol("stand-in-policy")
const policy = { filledStateOf, isFilled, isPlaceholder, isStandIn, placeholderKeys }

const build = async () => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    const subject = moduleRef.get<typeof policy>(POLICY)
    return {
        isStandIn: subject.isStandIn,
        stateOf: (values: Readonly<Record<string, string>>) => subject.filledStateOf(KEYS, (key) => values[key]),
        isFilled: (values: Readonly<Record<string, string>>) => subject.isFilled(new EnvSource(values), KEYS),
        isPlaceholder: (values: Readonly<Record<string, string>>, key: string) =>
            subject.isPlaceholder(new EnvSource(values), key),
        placeholderKeys: (values: Readonly<Record<string, string>>) => subject.placeholderKeys(new EnvSource(values)),
    }
}

/** What the call throws; undefined when it does not. */
const refusalOf = (call: () => unknown): unknown => {
    try {
        call()
    } catch (error) {
        return error
    }
    return undefined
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

    it("names the outside keys that still hold a stand-in, never their values", async () => {
        const subject = await build()
        const values = { MAIL_HOST: "smtp.placeholder.invalid", MAIL_USER: "mailer", OUTSIDE_ID: "placeholder-1" }
        expect(subject.placeholderKeys(values)).toEqual(["MAIL_HOST"])
        expect(subject.isPlaceholder(values, "MAIL_HOST")).toBe(true)
        expect(subject.isPlaceholder(values, "MAIL_USER")).toBe(false)
        expect(subject.isPlaceholder(values, "MAIL_FROM")).toBe(false)
    })

    it("turns an outside service on only with every key real, and off with none", async () => {
        const subject = await build()
        expect(subject.isFilled({ OUTSIDE_ID: "id", OUTSIDE_SECRET: "secret" })).toBe(true)
        expect(subject.isFilled({})).toBe(false)
        expect(subject.isFilled({ OUTSIDE_ID: "placeholder-1", OUTSIDE_SECRET: "placeholder-2" })).toBe(false)
    })

    it("refuses to boot on a half-filled set, naming the key", async () => {
        const subject = await build()
        expect(refusalOf(() => subject.isFilled({ OUTSIDE_ID: "id" }))).toMatchObject({
            code: ConfigErrorCode.KeyMissing,
            params: { key: "OUTSIDE_SECRET" },
        })
        expect(
            refusalOf(() => subject.isFilled({ OUTSIDE_ID: "id", OUTSIDE_SECRET: "placeholder-2" })),
        ).toMatchObject({ code: ConfigErrorCode.KeyPlaceholder, params: { key: "OUTSIDE_SECRET" } })
    })
})

import { Test } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { aiGatewayPlaceholderKeys } from "./ai-gateway-keys.policy"
import { AI_GATEWAY_KEY_ENV } from "./ai-gateway.config"

const POLICY = Symbol("ai-gateway-keys-policy")

const build = async () => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => aiGatewayPlaceholderKeys }],
    }).compile()
    const subject = moduleRef.get<typeof aiGatewayPlaceholderKeys>(POLICY)
    return (values: Readonly<Record<string, string>>) => subject(new EnvSource(values))
}

describe("the AI gateway keys policy", () => {
    it("names the upstream key while it holds a stand-in", async () => {
        const keysOf = await build()
        expect(keysOf({ [AI_GATEWAY_KEY_ENV]: "sk-placeholder-1" })).toEqual([AI_GATEWAY_KEY_ENV])
    })

    it("names nothing once the key is real, or while it is not declared", async () => {
        const keysOf = await build()
        expect(keysOf({ [AI_GATEWAY_KEY_ENV]: "sk-real" })).toEqual([])
        expect(keysOf({})).toEqual([])
    })
})

import { Test } from "@nestjs/testing"
import { EnvSource } from "@modules/platform/config"
import { parsePassportConfig } from "./passport.config"

const PARSE: unique symbol = Symbol("spec.passport-config")

/** The settings every deployment declares; the specs below add or leave out the GitHub OAuth app. Fixture values only. */
const REQUIRED = {
    AUTH_JWT_ISSUER: "https://api.fixture.example",
    AUTH_JWT_PRIVATE_KEY: "fixture-only",
    AUTH_WEB_ORIGIN: "https://app.fixture.example",
}

/** The GitHub OAuth app of a deployment that offers the GitHub door. Fixture values only. */
const GITHUB = {
    GITHUB_CLIENT_ID: "fixture-github-client",
    GITHUB_CLIENT_SECRET: "fixture-only",
    GITHUB_CALLBACK_URL: "https://api.fixture.example/auth/github/callback",
}

const build = async (): Promise<typeof parsePassportConfig> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: PARSE, useFactory: () => parsePassportConfig }],
    }).compile()
    return moduleRef.get(PARSE)
}

describe("parsePassportConfig", () => {
    it("registers no further provider when the deployment declares no GitHub OAuth app", async () => {
        const parse = await build()

        expect(parse(new EnvSource(REQUIRED)).providers).toEqual([])
        expect(parse(new EnvSource({ ...REQUIRED, GITHUB_CLIENT_ID: "" })).providers).toEqual([])
    })

    it("registers the GitHub provider with the declared client and callback when GITHUB_CLIENT_ID is set", async () => {
        const parse = await build()

        const providers = parse(new EnvSource({ ...REQUIRED, ...GITHUB })).providers ?? []

        expect(providers).toHaveLength(1)
        expect(providers[0]?.id).toBe("github")
        expect(providers[0]?.options).toMatchObject({
            clientId: "fixture-github-client",
            callbackUrl: "https://api.fixture.example/auth/github/callback",
        })
    })

    it("refuses a declared GitHub client without its secret", async () => {
        const parse = await build()

        expect(() => parse(new EnvSource({ ...REQUIRED, GITHUB_CLIENT_ID: "fixture-github-client" }))).toThrow()
    })
})

import { Test } from "@nestjs/testing"
import { AUTH_ERROR_CODES } from "@starci/auth/contracts"
import { createJwksVerifier } from "./jwks-verifier.adapter"

const VERIFIER_FACTORY: unique symbol = Symbol("spec.keycloak.jwks-verifier")

describe("createJwksVerifier", () => {
    it("refuses a malformed token with AccessTokenInvalid", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [{ provide: VERIFIER_FACTORY, useValue: createJwksVerifier }],
        }).compile()
        const create = moduleRef.get<typeof createJwksVerifier>(VERIFIER_FACTORY)
        const verify = create(
            {
                issuer: "https://identity.example",
                jwksUri: "https://identity.example/.well-known/jwks.json",
            },
            AUTH_ERROR_CODES.AccessTokenInvalid,
        )

        await expect(verify("not-a-jwt")).resolves.toEqual({
            kind: "refused",
            code: AUTH_ERROR_CODES.AccessTokenInvalid,
        })
    })
})

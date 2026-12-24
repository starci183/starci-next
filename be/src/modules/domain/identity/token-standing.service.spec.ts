import { Test } from "@nestjs/testing"
import { TokenStandingService } from "./token-standing.service"

describe("TokenStandingService", () => {
    it.each([
        ["ada@example.test", "ada@example.test"],
        [undefined, null],
    ])("answers the claims of the token and no role (email %s)", async (tokenEmail, email) => {
        const moduleRef = await Test.createTestingModule({ providers: [TokenStandingService] }).compile()

        await expect(moduleRef.get(TokenStandingService).standing("user-1", tokenEmail)).resolves.toEqual({
            subject: "user-1",
            roles: [],
            displayName: null,
            email,
        })
    })
})

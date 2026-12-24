import "reflect-metadata"
import { Test } from "@nestjs/testing"
import { mockEntityManager } from "@starci/jest-preset"
import { IDENTITY_ENTITY_MANAGER } from "@modules/platform/database"
import { AccountPresenceService } from "./account-presence.service"

const LIVE_ACCOUNTS = 'SELECT * FROM "public"."be_auth_live_accounts"($1)'
const KNOWN = "20000000-0000-4000-8000-000000000006"
const UNKNOWN = "20000000-0000-4000-8000-000000000009"

const build = async () => {
    const entityManager = mockEntityManager({ query: [LIVE_ACCOUNTS, [{ id: KNOWN }]] })
    const moduleRef = await Test.createTestingModule({
        providers: [AccountPresenceService, { provide: IDENTITY_ENTITY_MANAGER, useValue: entityManager }],
    }).compile()
    return { presence: moduleRef.get(AccountPresenceService), entityManager }
}

describe("AccountPresenceService.live", () => {
    it("leaves an unknown id out, asking once for the whole list", async () => {
        const { presence, entityManager } = await build()

        expect([...(await presence.live([KNOWN, UNKNOWN]))]).toEqual([KNOWN])
        expect(entityManager.query).toHaveBeenCalledTimes(1)
    })

    it("asks nothing for an empty list", async () => {
        const { presence, entityManager } = await build()

        expect((await presence.live([])).size).toBe(0)
        expect(entityManager.query).not.toHaveBeenCalled()
    })
})

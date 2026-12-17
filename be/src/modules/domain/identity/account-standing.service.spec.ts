import { Test } from "@nestjs/testing"
import { mockEntityManager } from "@starci/jest-preset"
import { IDENTITY_ENTITY_MANAGER } from "@modules/platform/database"
import { AccountStandingService } from "./account-standing.service"
import { IdentityErrorCode } from "./errors/identity.error"

const USER_BY_ID = 'SELECT * FROM "public"."be_auth_user_by_id"($1)'

describe("AccountStandingService", () => {
    it("falls back to token claims when no identity entity manager is bound", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [AccountStandingService],
        }).compile()
        const service = moduleRef.get(AccountStandingService)

        await expect(service.standing("user-1", "ada@example.test")).resolves.toEqual({
            subject: "user-1",
            roles: [],
            displayName: null,
            email: "ada@example.test",
        })
    })

    it("returns the standing account from the identity database", async () => {
        const em = mockEntityManager({
            query: [
                USER_BY_ID,
                [{ id: "user-1", email: "ada@example.test", meta: { full_name: "Ada", roles: ["REVIEWER"] }, disabled: false }],
            ],
        })
        const moduleRef = await Test.createTestingModule({
            providers: [AccountStandingService, { provide: IDENTITY_ENTITY_MANAGER, useValue: em }],
        }).compile()
        const service = moduleRef.get(AccountStandingService)

        await expect(service.standing("user-1", undefined)).resolves.toEqual({
            subject: "user-1",
            roles: ["REVIEWER"],
            displayName: "Ada",
            email: "ada@example.test",
        })
    })

    it("refuses missing or disabled accounts", async () => {
        const missingEm = mockEntityManager({ query: [USER_BY_ID, []] })
        const missingRef = await Test.createTestingModule({
            providers: [AccountStandingService, { provide: IDENTITY_ENTITY_MANAGER, useValue: missingEm }],
        }).compile()
        await expect(missingRef.get(AccountStandingService).standing("user-1", undefined)).rejects.toMatchObject({
            code: IdentityErrorCode.Unauthenticated,
        })

        const disabledEm = mockEntityManager({
            query: [USER_BY_ID, [{ id: "user-1", email: null, meta: {}, disabled: true }]],
        })
        const disabledRef = await Test.createTestingModule({
            providers: [AccountStandingService, { provide: IDENTITY_ENTITY_MANAGER, useValue: disabledEm }],
        }).compile()
        await expect(disabledRef.get(AccountStandingService).standing("user-1", undefined)).rejects.toMatchObject({
            code: IdentityErrorCode.AccountDisabled,
        })
    })
})

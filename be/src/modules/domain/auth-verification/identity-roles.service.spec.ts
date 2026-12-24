import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { IdentityErrorCode } from "@modules/domain/identity"
import {
    IDENTITY_API_GATEWAY,
    IdentityApiError,
    IdentityApiErrorCode,
    type IdentityApiGateway,
} from "@modules/integrations/identity-api"
import { IdentityRolesService } from "./identity-roles.service"

const build = async () => {
    const identityApi = mock<IdentityApiGateway>()
    const moduleRef = await Test.createTestingModule({
        providers: [IdentityRolesService, { provide: IDENTITY_API_GATEWAY, useValue: identityApi }],
    }).compile()
    return { service: moduleRef.get(IdentityRolesService), identityApi }
}

describe("IdentityRolesService", () => {
    it("answers the roles identity-api holds for the token", async () => {
        const { service, identityApi } = await build()
        identityApi.viewerRoles.mockResolvedValue(["TEACHER"])

        await expect(service.rolesOf("signed-token")).resolves.toEqual(["TEACHER"])
        expect(identityApi.viewerRoles).toHaveBeenCalledWith("signed-token")
    })

    it.each([
        [IdentityApiErrorCode.AccountDisabled, IdentityErrorCode.AccountDisabled],
        [IdentityApiErrorCode.Unauthenticated, IdentityErrorCode.Unauthenticated],
        [IdentityApiErrorCode.Unavailable, IdentityErrorCode.RolesUnavailable],
    ])("passes on %s as %s, never as no role", async (from, to) => {
        const { service, identityApi } = await build()
        identityApi.viewerRoles.mockRejectedValue(new IdentityApiError({ code: from }))

        await expect(service.rolesOf("signed-token")).rejects.toThrow(to)
    })
})

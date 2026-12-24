import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { IdentityErrorCode } from "@modules/domain/identity"
import {
    CAREER_API_GATEWAY,
    CareerApiError,
    CareerApiErrorCode,
    type CareerApiGateway,
} from "@modules/integrations/career-api"
import { DeviceCredentialService } from "./device-credential.service"

const build = async () => {
    const careerApi = mock<CareerApiGateway>()
    const moduleRef = await Test.createTestingModule({
        providers: [DeviceCredentialService, { provide: CAREER_API_GATEWAY, useValue: careerApi }],
    }).compile()
    return { service: moduleRef.get(DeviceCredentialService), careerApi }
}

describe("DeviceCredentialService", () => {
    it("is the learner who paired the device, as career-api answers for this token", async () => {
        const { service, careerApi } = await build()
        careerApi.relayDeviceSelf.mockResolvedValue({ deviceId: "d1", learnerId: "l1" })

        await expect(service.authenticate({ kind: "tool-token" }, "Bearer device-token")).resolves.toEqual({
            kind: "tool-token",
            subject: "d1",
            workspaceId: "l1",
        })
        expect(careerApi.relayDeviceSelf).toHaveBeenCalledWith("device-token")
    })

    it("asks on every call, so a device revoked a moment ago is refused", async () => {
        const { service, careerApi } = await build()
        careerApi.relayDeviceSelf
            .mockResolvedValueOnce({ deviceId: "d1", learnerId: "l1" })
            .mockRejectedValueOnce(new CareerApiError({ code: CareerApiErrorCode.DeviceRefused }))

        await service.authenticate({ kind: "tool-token" }, "Bearer device-token")

        await expect(service.authenticate({ kind: "tool-token" }, "Bearer device-token")).rejects.toThrow(
            CareerApiErrorCode.DeviceRefused,
        )
    })

    it("says try again while career-api is away", async () => {
        const { service, careerApi } = await build()
        careerApi.relayDeviceSelf.mockRejectedValue(new CareerApiError({ code: CareerApiErrorCode.Unavailable }))

        await expect(service.authenticate({ kind: "tool-token" }, "Bearer device-token")).rejects.toThrow(
            CareerApiErrorCode.Unavailable,
        )
    })

    it.each([
        ["another credential family", "run-token", "Bearer device-token"],
        ["no bearer", "tool-token", ""],
        ["a signed session token", "tool-token", "Bearer aaa.bbb.ccc"],
    ] as const)("refuses %s without asking career-api", async (_label, kind, authorization) => {
        const { service, careerApi } = await build()

        await expect(service.authenticate({ kind }, authorization)).rejects.toThrow(IdentityErrorCode.Unauthenticated)
        expect(careerApi.relayDeviceSelf).not.toHaveBeenCalled()
    })
})

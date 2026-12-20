import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { assertSubscriber } from "./project-access.policy"
import type { ProjectEntitlementPort } from "./project-entitlement.port"

const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"
const POLICY = Symbol("project-access-policy")
const policy = { assertSubscriber }

const build = async (): Promise<typeof policy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    return moduleRef.get<typeof policy>(POLICY)
}

describe("assertSubscriber", () => {
    it("lets a subscriber through, asking the one entitlement question", async () => {
        const { assertSubscriber: check } = await build()
        const entitlement = mock<ProjectEntitlementPort>()
        entitlement.getHasActiveEntitlement.mockResolvedValue(true)

        await expect(check(entitlement, LEARNER)).resolves.toBeUndefined()

        expect(entitlement.getHasActiveEntitlement).toHaveBeenCalledWith(LEARNER)
    })

    it("refuses a learner without Premium with the typed Projects code", async () => {
        const { assertSubscriber: check } = await build()
        const entitlement = mock<ProjectEntitlementPort>()
        entitlement.getHasActiveEntitlement.mockResolvedValue(false)

        await expect(check(entitlement, LEARNER)).rejects.toMatchObject({
            code: "PROJECT_PREMIUM_REQUIRED",
        })
    })
})

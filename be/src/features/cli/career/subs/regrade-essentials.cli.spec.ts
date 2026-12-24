import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { EssentialsRegradeService } from "@modules/domain/career"
import { RegradeEssentialsCli } from "./regrade-essentials.cli"

describe("RegradeEssentialsCli", () => {
    it("grades every practising item once", async () => {
        const regrades = mock<EssentialsRegradeService>()
        regrades.regradeAll.mockResolvedValue(4)
        const moduleRef = await Test.createTestingModule({
            providers: [RegradeEssentialsCli, { provide: EssentialsRegradeService, useValue: regrades }],
        }).compile()

        await expect(moduleRef.get(RegradeEssentialsCli).run()).resolves.toBeUndefined()

        expect(regrades.regradeAll).toHaveBeenCalledTimes(1)
    })
})

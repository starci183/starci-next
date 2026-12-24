import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { AccountDisabledAnnouncementService } from "@modules/domain/account-standing"
import { AnnounceDisabledAccountsCli } from "./announce-disabled.cli"

describe("AnnounceDisabledAccountsCli", () => {
    it("announces the accounts once", async () => {
        const accounts = mock<AccountDisabledAnnouncementService>()
        accounts.announceAll.mockResolvedValue({ disabled: 1, enabled: 0 })
        const moduleRef = await Test.createTestingModule({
            providers: [
                AnnounceDisabledAccountsCli,
                { provide: AccountDisabledAnnouncementService, useValue: accounts },
            ],
        }).compile()

        await expect(moduleRef.get(AnnounceDisabledAccountsCli).run()).resolves.toBeUndefined()

        expect(accounts.announceAll).toHaveBeenCalledTimes(1)
    })
})

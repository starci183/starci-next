import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { HarnessProvedAnnouncementService } from "@modules/domain/harness"
import { AnnounceProvedCli } from "./announce-proved.cli"

describe("AnnounceProvedCli run", () => {
    it("announces the builds the stored proof already proves", async () => {
        const announcements = mock<HarnessProvedAnnouncementService>({
            announceStored: jest.fn().mockResolvedValue({ learners: 1, proved: 1 }),
        })
        const moduleRef = await Test.createTestingModule({
            providers: [AnnounceProvedCli, { provide: HarnessProvedAnnouncementService, useValue: announcements }],
        }).compile()

        await expect(moduleRef.get(AnnounceProvedCli).run()).resolves.toBeUndefined()

        expect(announcements.announceStored).toHaveBeenCalledTimes(1)
    })
})

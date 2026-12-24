import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { RelayRunAnnouncementService } from "@modules/domain/relay"
import { AnnounceRelayRunsCli } from "./announce-relay-runs.cli"

describe("AnnounceRelayRunsCli run", () => {
    it("announces the results the relay already holds", async () => {
        const announcements = mock<RelayRunAnnouncementService>({ announceStored: jest.fn().mockResolvedValue(3) })
        const moduleRef = await Test.createTestingModule({
            providers: [AnnounceRelayRunsCli, { provide: RelayRunAnnouncementService, useValue: announcements }],
        }).compile()

        await expect(moduleRef.get(AnnounceRelayRunsCli).run()).resolves.toBeUndefined()

        expect(announcements.announceStored).toHaveBeenCalledTimes(1)
    })
})

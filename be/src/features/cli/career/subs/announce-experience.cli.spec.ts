import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { ExperienceAnnouncementService } from "@modules/domain/career"
import { AnnounceExperienceCli } from "./announce-experience.cli"

describe("AnnounceExperienceCli", () => {
    it("announces every signed item once", async () => {
        const announcements = mock<ExperienceAnnouncementService>()
        announcements.announceAll.mockResolvedValue(4)
        const moduleRef = await Test.createTestingModule({
            providers: [AnnounceExperienceCli, { provide: ExperienceAnnouncementService, useValue: announcements }],
        }).compile()

        await expect(moduleRef.get(AnnounceExperienceCli).run()).resolves.toBeUndefined()

        expect(announcements.announceAll).toHaveBeenCalledTimes(1)
    })
})

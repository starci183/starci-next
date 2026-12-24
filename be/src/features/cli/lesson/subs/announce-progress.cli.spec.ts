import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { AttemptProofAnnouncementService } from "@modules/domain/attempt"
import { AnnounceLessonProgressCli } from "./announce-progress.cli"

describe("AnnounceLessonProgressCli", () => {
    it("announces every proved outcome once", async () => {
        const announcements = mock<AttemptProofAnnouncementService>()
        announcements.announceAll.mockResolvedValue(4)
        const moduleRef = await Test.createTestingModule({
            providers: [
                AnnounceLessonProgressCli,
                { provide: AttemptProofAnnouncementService, useValue: announcements },
            ],
        }).compile()

        await expect(moduleRef.get(AnnounceLessonProgressCli).run()).resolves.toBeUndefined()

        expect(announcements.announceAll).toHaveBeenCalledTimes(1)
    })
})

import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LessonCatalogAnnouncementService } from "@modules/domain/lesson"
import { AnnounceLessonCatalogCli } from "./announce-catalog.cli"

describe("AnnounceLessonCatalogCli", () => {
    it("announces every live lesson once", async () => {
        const announcements = mock<LessonCatalogAnnouncementService>()
        announcements.announceAll.mockResolvedValue(4)
        const moduleRef = await Test.createTestingModule({
            providers: [
                AnnounceLessonCatalogCli,
                { provide: LessonCatalogAnnouncementService, useValue: announcements },
            ],
        }).compile()

        await expect(moduleRef.get(AnnounceLessonCatalogCli).run()).resolves.toBeUndefined()

        expect(announcements.announceAll).toHaveBeenCalledTimes(1)
    })
})

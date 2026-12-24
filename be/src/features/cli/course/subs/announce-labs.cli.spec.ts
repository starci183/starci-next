import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CourseLabAnnouncementService } from "@modules/domain/course"
import { AnnounceCourseLabsCli } from "./announce-labs.cli"

describe("AnnounceCourseLabsCli", () => {
    it("announces the labs once", async () => {
        const labs = mock<CourseLabAnnouncementService>()
        labs.announceAll.mockResolvedValue({ announced: 1, withdrawn: 0, unchanged: 0 })
        const moduleRef = await Test.createTestingModule({
            providers: [AnnounceCourseLabsCli, { provide: CourseLabAnnouncementService, useValue: labs }],
        }).compile()

        await expect(moduleRef.get(AnnounceCourseLabsCli).run()).resolves.toBeUndefined()

        expect(labs.announceAll).toHaveBeenCalledTimes(1)
    })
})

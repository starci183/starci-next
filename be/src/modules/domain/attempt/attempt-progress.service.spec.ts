import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { LessonReadService } from "@modules/domain/lesson"
import { AttemptGuestService } from "./attempt-guest.service"
import { AttemptMarkService } from "./attempt-mark.service"
import { AttemptProgressService } from "./attempt-progress.service"
import { AttemptReadService } from "./attempt-read.service"
import { ATTEMPT_RELAY_RUNS, type AttemptRelayRuns } from "./attempt-relay.port"

describe("AttemptProgressService", () => {
    it("combines attempt progress with read section ids", async () => {
        const guests = mock<AttemptGuestService>({})
        const attempts = mock<AttemptReadService>({
            progress: jest.fn().mockResolvedValue({ lessonId: "demo", attempts: [], outcomes: [], phases: [] }),
        })
        const marks = mock<AttemptMarkService>({
            readSectionIds: jest.fn().mockResolvedValue(["sec-1"]),
        })
        const lessons = mock<LessonReadService>({})
        const runs = mock<AttemptRelayRuns>({})
        const moduleRef = await Test.createTestingModule({
            providers: [
                AttemptProgressService,
                { provide: AttemptGuestService, useValue: guests },
                { provide: AttemptReadService, useValue: attempts },
                { provide: AttemptMarkService, useValue: marks },
                { provide: LessonReadService, useValue: lessons },
                { provide: ATTEMPT_RELAY_RUNS, useValue: runs },
            ],
        }).compile()
        const service = moduleRef.get(AttemptProgressService)

        await expect(service.progressWithReads("learner-1", "demo", "vi")).resolves.toMatchObject({
            lessonId: "demo",
            readSectionIds: ["sec-1"],
        })
    })
})

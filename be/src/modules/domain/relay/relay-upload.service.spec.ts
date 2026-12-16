import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { RelayFeedService } from "./relay-feed.service"
import { RelayLabService } from "./relay-lab.service"
import { RelayUploadService } from "./relay-upload.service"

describe("RelayUploadService", () => {
    it("routes lab uploads to RelayLabService and feed uploads to RelayFeedService", async () => {
        const feed = mock<RelayFeedService>({
            upload: jest.fn().mockResolvedValue({ eventId: "e-feed", accepted: true }),
        })
        const lab = mock<RelayLabService>({
            upload: jest.fn().mockResolvedValue({ eventId: "e-lab", accepted: true }),
        })
        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayUploadService,
                { provide: RelayFeedService, useValue: feed },
                { provide: RelayLabService, useValue: lab },
            ],
        }).compile()
        const service = moduleRef.get(RelayUploadService)
        const device = { learnerId: "l-1", deviceId: "d-1" }

        await expect(
            service.upload(device, { kind: "log", eventId: "e-feed", taskId: "t-1", runId: "r-1", text: "ok" }),
        ).resolves.toEqual({ eventId: "e-feed", accepted: true })
        await expect(
            service.upload(device, {
                kind: "lab.boot",
                eventId: "e-lab",
                taskId: "t-1",
                runId: "r-1",
                boot: { stage: "machine", status: "done", detail: "ok", durationMs: 1 },
            }),
        ).resolves.toEqual({ eventId: "e-lab", accepted: true })
    })
})

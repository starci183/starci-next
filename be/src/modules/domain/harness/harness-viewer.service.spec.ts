import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { HarnessReadService } from "./harness-read.service"
import { HARNESS_RELAY_RESULTS, type HarnessRelayResults } from "./harness-relay.port"
import { HarnessViewerService } from "./harness-viewer.service"

describe("HarnessViewerService", () => {
    it("delegates guest hub reads to HarnessReadService with empty relayed results", async () => {
        const harness = mock<HarnessReadService>({
            hub: jest.fn().mockResolvedValue({ parts: [] }),
        })
        const relay = mock<HarnessRelayResults>({})
        const moduleRef = await Test.createTestingModule({
            providers: [
                HarnessViewerService,
                { provide: HarnessReadService, useValue: harness },
                { provide: HARNESS_RELAY_RESULTS, useValue: relay },
            ],
        }).compile()
        const service = moduleRef.get(HarnessViewerService)

        await expect(service.hub({ locale: "en" })).resolves.toEqual({ parts: [] })
        expect(harness.hub).toHaveBeenCalledWith(undefined, "en", [], [])
    })
})

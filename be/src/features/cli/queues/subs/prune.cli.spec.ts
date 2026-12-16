import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { JobPruneService } from "@modules/platform/jobs"
import { QueuesPruneCli } from "./prune.cli"

describe("QueuesPruneCli", () => {
    it("delegates to JobPruneService.prune", async () => {
        const jobPrune = mock<JobPruneService>()
        jobPrune.prune.mockResolvedValue({ queueRows: 12, jobRows: 5, effectRows: 3, batches: 1 })
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesPruneCli, { provide: JobPruneService, useValue: jobPrune }],
        }).compile()

        await moduleRef.get(QueuesPruneCli).run()

        expect(jobPrune.prune).toHaveBeenCalledTimes(1)
    })

    it("throws when JobPruneService is unavailable because CORE_DB_URL is not configured", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesPruneCli],
        }).compile()

        await expect(moduleRef.get(QueuesPruneCli).run()).rejects.toThrow("CORE_DB_URL is required for `queues prune`")
    })
})

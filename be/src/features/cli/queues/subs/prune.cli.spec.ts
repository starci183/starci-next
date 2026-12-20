import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { JOB_PRUNE, type JobPruneService } from "@modules/platform/jobs"
import { QueuesPruneCli } from "./prune.cli"

describe("QueuesPruneCli", () => {
    it("delegates to JobPruneService.prune", async () => {
        const jobPrune = mock<JobPruneService>()
        jobPrune.prune.mockResolvedValue({ queueRows: 12, jobRows: 5, effectRows: 3, batches: 1 })
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesPruneCli, { provide: JOB_PRUNE, useValue: jobPrune }],
        }).compile()

        await moduleRef.get(QueuesPruneCli).run()

        expect(jobPrune.prune).toHaveBeenCalledTimes(1)
    })

    it("cannot be built without JobPruneService, which the jobs module binds to its token", async () => {
        await expect(Test.createTestingModule({ providers: [QueuesPruneCli] }).compile()).rejects.toThrow(
            "Symbol(platform.jobs.prune)",
        )
    })
})

import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { ParkedJobResumeRequestsService } from "@modules/platform/jobs"
import { QueuesResumeCli } from "./resume.cli"

describe("QueuesResumeCli", () => {
    it("delegates a trimmed job id to ParkedJobResumeRequestsService.request", async () => {
        const resumeRequests = mock<ParkedJobResumeRequestsService>()
        resumeRequests.request.mockResolvedValue(undefined)
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesResumeCli, { provide: ParkedJobResumeRequestsService, useValue: resumeRequests }],
        }).compile()
        const cli = moduleRef.get(QueuesResumeCli)

        await cli.run([], { job: cli.parseJob(" job-123 ") })

        expect(resumeRequests.request).toHaveBeenCalledWith("job-123")
        expect(resumeRequests.request).toHaveBeenCalledTimes(1)
    })

    it("delegates undefined when no job id is provided", async () => {
        const resumeRequests = mock<ParkedJobResumeRequestsService>()
        resumeRequests.request.mockResolvedValue(undefined)
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesResumeCli, { provide: ParkedJobResumeRequestsService, useValue: resumeRequests }],
        }).compile()

        await moduleRef.get(QueuesResumeCli).run([])

        expect(resumeRequests.request).toHaveBeenCalledWith(undefined)
        expect(resumeRequests.request).toHaveBeenCalledTimes(1)
    })

    it("throws when ParkedJobResumeRequestsService is unavailable because CORE_DB_URL is not configured", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesResumeCli],
        }).compile()

        await expect(moduleRef.get(QueuesResumeCli).run([])).rejects.toThrow(
            "CORE_DB_URL is required for `queues resume`",
        )
    })
})

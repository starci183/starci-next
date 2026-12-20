import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { PARKED_JOB_RESUME_REQUESTS, type ParkedJobResumeRequestsService } from "@modules/platform/jobs"
import { QueuesResumeCli } from "./resume.cli"

describe("QueuesResumeCli", () => {
    it("delegates the job id as typed to ParkedJobResumeRequestsService.request, which trims it", async () => {
        const resumeRequests = mock<ParkedJobResumeRequestsService>()
        resumeRequests.request.mockResolvedValue(undefined)
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesResumeCli, { provide: PARKED_JOB_RESUME_REQUESTS, useValue: resumeRequests }],
        }).compile()
        const cli = moduleRef.get(QueuesResumeCli)

        await cli.run([], { job: cli.parseJob(" job-123 ") })

        expect(resumeRequests.request).toHaveBeenCalledWith(" job-123 ")
        expect(resumeRequests.request).toHaveBeenCalledTimes(1)
    })

    it("delegates undefined when no job id is provided", async () => {
        const resumeRequests = mock<ParkedJobResumeRequestsService>()
        resumeRequests.request.mockResolvedValue(undefined)
        const moduleRef = await Test.createTestingModule({
            providers: [QueuesResumeCli, { provide: PARKED_JOB_RESUME_REQUESTS, useValue: resumeRequests }],
        }).compile()

        await moduleRef.get(QueuesResumeCli).run([])

        expect(resumeRequests.request).toHaveBeenCalledWith(undefined)
        expect(resumeRequests.request).toHaveBeenCalledTimes(1)
    })

    it("cannot be built without ParkedJobResumeRequestsService, which the jobs module binds to its token", async () => {
        await expect(Test.createTestingModule({ providers: [QueuesResumeCli] }).compile()).rejects.toThrow(
            "Symbol(platform.jobs.parked-resume-requests)",
        )
    })
})

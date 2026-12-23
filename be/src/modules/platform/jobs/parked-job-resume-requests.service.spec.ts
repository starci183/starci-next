import { Test } from "@nestjs/testing"
import { FakeClock, fakeIds, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { IDS } from "@modules/platform/ids"
import { JobsErrorCode } from "./errors/jobs.error"
import { PARKED_JOBS_SWEEP_QUEUE } from "./jobs.contracts"
import { JOBS_MANAGERS, JOBS_OPTIONS } from "./jobs.decorators"
import { ParkedJobResumeRequestsService } from "./parked-job-resume-requests.service"

const QUEUE_WRITE_SQL = 'SELECT * FROM "commerce_jobs"."queue_write"($1, $2, $3, $4)'
const AT = "2026-02-03T04:05:06.000Z"

const build = async (connected = true) => {
    const manager = mockEntityManager({ query: [QUEUE_WRITE_SQL, []] })
    const tx = fakeTransaction(manager)
    const moduleRef = connected
        ? await Test.createTestingModule({
              providers: [
                  ParkedJobResumeRequestsService,
                  { provide: JOBS_MANAGERS, useValue: [manager] },
                  { provide: CLOCK, useValue: new FakeClock(AT) },
                  { provide: JOBS_OPTIONS, useValue: { schema: "commerce_jobs" } },
                  { provide: IDS, useValue: fakeIds() },
              ],
          }).compile()
        : await Test.createTestingModule({
              providers: [
                  ParkedJobResumeRequestsService,
                  { provide: JOBS_MANAGERS, useValue: [] },
                  { provide: CLOCK, useValue: new FakeClock(AT) },
                  { provide: JOBS_OPTIONS, useValue: { schema: "commerce_jobs" } },
                  { provide: IDS, useValue: fakeIds() },
              ],
          }).compile()
    return { requests: moduleRef.get(ParkedJobResumeRequestsService), manager, tx }
}

describe("ParkedJobResumeRequestsService", () => {
    it("writes the resume of one job on the sweep queue through the outbox, in one transaction", async () => {
        const { requests, manager, tx } = await build()

        await requests.request("job-7")

        expect(manager.query).toHaveBeenCalledWith(QUEUE_WRITE_SQL, [
            PARKED_JOBS_SWEEP_QUEUE,
            { jobId: "job-7" },
            new Date(AT),
            expect.stringMatching(/^resume:/),
        ])
        expect(tx.commits).toBe(1)
    })

    it("asks for every parked job when no id or an empty one is given", async () => {
        const { requests, manager } = await build()

        await requests.request()
        await requests.request("")

        expect(manager.query).toHaveBeenNthCalledWith(1, QUEUE_WRITE_SQL, [
            PARKED_JOBS_SWEEP_QUEUE,
            {},
            new Date(AT),
            expect.stringMatching(/^resume:/),
        ])
        expect(manager.query).toHaveBeenNthCalledWith(2, QUEUE_WRITE_SQL, [
            PARKED_JOBS_SWEEP_QUEUE,
            {},
            new Date(AT),
            expect.stringMatching(/^resume:/),
        ])
    })

    it("refuses without the connection of the job table", async () => {
        const { requests } = await build(false)

        await expect(requests.request("job-7")).rejects.toMatchObject({ code: JobsErrorCode.ConnectionMissing })
    })
})

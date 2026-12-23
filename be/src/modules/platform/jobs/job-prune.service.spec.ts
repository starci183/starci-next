import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { databaseRetention } from "@modules/platform/queue"
import { JobsErrorCode } from "./errors/jobs.error"
import { JOB_PRUNE_STORES } from "./jobs.decorators"
import { JOBS_PRUNE_BATCH, JobPruneService } from "./job-prune.service"

const PRUNE_SQL = 'SELECT * FROM "commerce_jobs"."job_prune_by_kind"($1, $2, $3)'
const AT = "2026-02-03T04:05:06.000Z"

const build = async (batches: ReadonlyArray<ReadonlyArray<object>>) => {
    const em = mockEntityManager()
    for (const rows of batches) em.query.mockResolvedValueOnce([...rows])
    const moduleRef = await Test.createTestingModule({
        providers: [
            JobPruneService,
            { provide: JOB_PRUNE_STORES, useValue: [{ manager: em, schema: "commerce_jobs" }] },
            { provide: CLOCK, useValue: new FakeClock(AT) },
        ],
    }).compile()
    return { service: moduleRef.get(JobPruneService), em }
}

describe("JobPruneService", () => {
    it("stops after one batch when fewer than JOBS_PRUNE_BATCH jobs are deleted", async () => {
        const { service, em } = await build([[{ queue_rows: "12", job_rows: "12", effect_rows: "0" }]])

        const result = await service.prune()

        expect(result).toEqual({ queueRows: 12, jobRows: 12, effectRows: 0, batches: 1 })
        expect(em.query).toHaveBeenCalledTimes(1)
        expect(em.query).toHaveBeenCalledWith(PRUNE_SQL, [new Date(AT), JOBS_PRUNE_BATCH, databaseRetention])
    })

    it("continues across full batches until a partial batch finishes", async () => {
        const { service, em } = await build([
            [{ queue_rows: String(JOBS_PRUNE_BATCH), job_rows: String(JOBS_PRUNE_BATCH), effect_rows: "0" }],
            [{ queue_rows: "35", job_rows: "40", effect_rows: "2" }],
        ])

        const result = await service.prune()

        expect(result).toEqual({
            queueRows: JOBS_PRUNE_BATCH + 35,
            jobRows: JOBS_PRUNE_BATCH + 40,
            effectRows: 2,
            batches: 2,
        })
        expect(em.query).toHaveBeenCalledTimes(2)
    })

    it("stops at the configured batch ceiling", async () => {
        const full = [{ queue_rows: String(JOBS_PRUNE_BATCH), job_rows: String(JOBS_PRUNE_BATCH), effect_rows: "0" }]
        const { service, em } = await build([full, full])

        const result = await service.prune(2)

        expect(result.batches).toBe(2)
        expect(em.query).toHaveBeenCalledTimes(2)
    })

    it("cleans every job table it is given, each in its own schema, and adds up the totals", async () => {
        const commerce = mockEntityManager()
        const career = mockEntityManager()
        commerce.query.mockResolvedValueOnce([{ queue_rows: "1", job_rows: "2", effect_rows: "0" }])
        career.query.mockResolvedValueOnce([{ queue_rows: "3", job_rows: "4", effect_rows: "0" }])
        const moduleRef = await Test.createTestingModule({
            providers: [
                JobPruneService,
                {
                    provide: JOB_PRUNE_STORES,
                    useValue: [
                        { manager: commerce, schema: "commerce_jobs" },
                        { manager: career, schema: "career_jobs" },
                    ],
                },
                { provide: CLOCK, useValue: new FakeClock(AT) },
            ],
        }).compile()

        const result = await moduleRef.get(JobPruneService).prune()

        expect(result).toEqual({ queueRows: 4, jobRows: 6, effectRows: 0, batches: 2 })
        expect(commerce.query.mock.calls[0]?.[0]).toBe(PRUNE_SQL)
        expect(career.query.mock.calls[0]?.[0]).toBe('SELECT * FROM "career_jobs"."job_prune_by_kind"($1, $2, $3)')
    })

    it("throws ConnectionMissing when no job table is registered", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [
                JobPruneService,
                { provide: JOB_PRUNE_STORES, useValue: [] },
                { provide: CLOCK, useValue: new FakeClock(AT) },
            ],
        }).compile()

        await expect(moduleRef.get(JobPruneService).prune()).rejects.toMatchObject({
            code: JobsErrorCode.ConnectionMissing,
        })
    })
})

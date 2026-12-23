import {
    failure,
    fencedJobsOf,
    gatedProcessor,
    leaseEnd,
    pause,
    SpecProcessor,
    until,
} from "../../world/fenced-jobs.client"
import { jobsWorldModule } from "../../world/jobs-world.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * fenced-job (integration): the real runner over the job rows of a real PostgreSQL. A claim is owned by one worker at a time, a
 * worker that lost its claim changes nothing, and a job never ends because a delivery met the claim of a worker that died.
 */
describe("fenced-job pattern (integration)", () => {
    const world = useTestWorld({ modules: [jobsWorldModule] })
    const jobs = fencedJobsOf(world)

    it("fenced-job/claim-bumps-token: a retry after a failure claims the same job under a higher token", async () => {
        const broken = new SpecProcessor(() => failure("transient"))
        const working = new SpecProcessor()

        await expect(jobs.deliver(broken, "bump")).rejects.toMatchObject({ failureClass: "transient" })
        expect(await jobs.stored("bump")).toMatchObject({ status: "failed", token: 1 })
        await jobs.deliver(working, "bump", 2)

        expect(await jobs.stored("bump")).toMatchObject({ status: "done", token: 2 })
        expect(working.claimed[0]?.jobId).toBe(broken.claimed[0]?.jobId)
    })

    it("fenced-job/zombie-fenced-out: a worker that outlives its claim cannot finish the job of the next one", async () => {
        const zombie = gatedProcessor()
        const next = gatedProcessor()
        const zombieRun = jobs.deliver(zombie.processor, "zombie")
        await leaseEnd()
        const nextRun = jobs.deliver(next.processor, "zombie")
        await pause(200)

        zombie.release()
        await expect(zombieRun).resolves.toBeUndefined()
        expect(await jobs.stored("zombie")).toMatchObject({ status: "running", token: 2 })

        next.release()
        await nextRun
        expect(await jobs.stored("zombie")).toMatchObject({ status: "done", token: 2 })
    })

    it("fenced-job/redispatch-isolated: a resumed job keeps its recorded step and its effect key, under a run key of its own", async () => {
        const claims = jobs.claims()
        const runKeys: Array<string> = []
        const effectKeys: Array<string> = []
        const breaking = new SpecProcessor(async (job) => {
            runKeys.push(claims.runKey(job, "charge"))
            effectKeys.push(claims.effectKey(job, "charge"))
            await claims.advance({ jobId: job.jobId, expectedFencingToken: job.fencingToken, step: "charge" })
            await failure("code")
        })
        const fixed = new SpecProcessor((job) => {
            runKeys.push(claims.runKey(job, "charge"))
            effectKeys.push(claims.effectKey(job, "charge"))
            return Promise.resolve()
        })
        await jobs.deliver(breaking, "resumed")
        expect(await jobs.stored("resumed")).toMatchObject({ status: "failed_awaiting_fix", failureClass: "code" })
        const jobId = breaking.claimed[0]?.jobId ?? ""

        const [resumed] = await claims.resume({ jobId })
        expect(resumed?.deliveryId).toBe("resumed:r1")
        await jobs.deliver(fixed, "resumed:r1")

        expect(fixed.claimed[0]).toMatchObject({ jobId, currentStep: "charge", fencingToken: 2 })
        expect(effectKeys).toHaveLength(2)
        expect(new Set(effectKeys).size).toBe(1)
        expect(new Set(runKeys).size).toBe(2)
        expect(await jobs.stored("resumed")).toMatchObject({ status: "done" })
    })
})

/** What becomes of a job whose worker died in the middle of it. */
describe("fenced-job after a dead worker (integration)", () => {
    const world = useTestWorld({ modules: [jobsWorldModule] })
    const jobs = fencedJobsOf(world)

    it("fenced-job/dead-worker-loses-nothing: a delivery that meets a live claim comes again after it, and the job is done", async () => {
        const dead = gatedProcessor()
        const next = new SpecProcessor()
        const deadRun = jobs.deliver(dead.processor, "dead")
        await pause(200)

        const deferral = await jobs.deliver(next, "dead", 2)
        expect(next.claimed).toHaveLength(0)
        expect(deferral?.redeliverAt).toBeInstanceOf(Date)

        await until(deferral?.redeliverAt ?? new Date(0))
        await expect(jobs.deliver(next, "dead", 2)).resolves.toBeUndefined()
        expect(await jobs.stored("dead")).toMatchObject({ status: "done", token: 2 })

        dead.release()
        await deadRun
        await expect(jobs.deliver(next, "dead", 3)).resolves.toBeUndefined()
        expect(next.claimed).toHaveLength(1)
    })

    it("fenced-job/failed-meanwhile-is-owed: a job that failed after a delivery got no claim still comes again", async () => {
        const claims = jobs.claims()
        const failing = new SpecProcessor(() => failure("transient"))
        await expect(jobs.deliver(failing, "meanwhile")).rejects.toMatchObject({ failureClass: "transient" })
        expect(await jobs.stored("meanwhile")).toMatchObject({ status: "failed" })
        await expect(claims.heldUntil("meanwhile")).resolves.toBeInstanceOf(Date)

        await jobs.deliver(new SpecProcessor(), "meanwhile", 2)

        await expect(claims.heldUntil("meanwhile")).resolves.toBeNull()
    })

    it("fenced-job/worker-killer-is-parked: a job whose worker stopped on every attempt is parked and not run again", async () => {
        const never = new SpecProcessor()

        await jobs.deliver(never, "killer", 6)

        expect(never.claimed).toHaveLength(0)
        expect(await jobs.stored("killer")).toMatchObject({ status: "failed_awaiting_fix", failureClass: "code" })
    })
})

import { Test } from "@nestjs/testing"
import { ATTEMPTS, BACKOFF_MS, jobNameOf } from "./queue.policy"

const QUEUE_POLICY = Symbol("queue-policy")

interface QueuePolicyExports {
    readonly ATTEMPTS: typeof ATTEMPTS
    readonly BACKOFF_MS: typeof BACKOFF_MS
    readonly jobNameOf: typeof jobNameOf
}

const build = async () => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: QUEUE_POLICY, useFactory: () => ({ ATTEMPTS, BACKOFF_MS, jobNameOf }) }],
    }).compile()
    return moduleRef.get<QueuePolicyExports>(QUEUE_POLICY)
}

describe("queue policy", () => {
    it("declares the retry and retention budget of every job", async () => {
        const policy = await build()
        expect({
            attempts: policy.ATTEMPTS,
            backoffMs: policy.BACKOFF_MS,
        }).toEqual({
            attempts: 5,
            backoffMs: 1000,
        })
    })

    it("uses the queue name as the BullMQ job name", async () => {
        const policy = await build()
        expect(policy.jobNameOf("orders")).toBe("orders")
    })
})

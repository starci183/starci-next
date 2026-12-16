import { Test } from "@nestjs/testing"
import { brokerRetention, databaseRetention, retentionOf } from "./retention.policy"

const RETENTION_POLICY = Symbol("retention-policy")

interface RetentionPolicyExports {
    readonly brokerRetention: typeof brokerRetention
    readonly databaseRetention: typeof databaseRetention
    readonly retentionOf: typeof retentionOf
}

const build = async () => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: RETENTION_POLICY, useFactory: () => ({ brokerRetention, databaseRetention, retentionOf }) }],
    }).compile()
    return moduleRef.get<RetentionPolicyExports>(RETENTION_POLICY)
}

describe("queue retention", () => {
    it("uses the same fallback for unlisted kinds and inherited properties", async () => {
        const policy = await build()
        const fallback = policy.retentionOf("__proto__")
        expect(policy.brokerRetention("__proto__")).toEqual({
            removeOnComplete: { age: fallback.completedSeconds },
            removeOnFail: { age: fallback.failedSeconds },
        })
        expect(policy.databaseRetention).toContain(`"defaultDays":${fallback.doneDays}`)
    })
})

import { Test } from "@nestjs/testing"
import { DEFAULT_ESSENTIAL_FREE_PARTS } from "./entitlement.contracts"
import { essentialFreePartsOf, lockedEssentialPartsOf, openEssentialPartsOf } from "./entitlement-essential.policy"

const ESSENTIAL_POLICY = Symbol("entitlement.essential-policy")

interface EssentialPolicyExports {
    readonly essentialFreePartsOf: typeof essentialFreePartsOf
    readonly openEssentialPartsOf: typeof openEssentialPartsOf
    readonly lockedEssentialPartsOf: typeof lockedEssentialPartsOf
}

const build = async (): Promise<EssentialPolicyExports> => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            {
                provide: ESSENTIAL_POLICY,
                useFactory: () => ({ essentialFreePartsOf, openEssentialPartsOf, lockedEssentialPartsOf }),
            },
        ],
    }).compile()
    return moduleRef.get<EssentialPolicyExports>(ESSENTIAL_POLICY)
}

describe("essential free parts", () => {
    it("leaves only Opening free when nothing is set", async () => {
        const policy = await build()
        expect(DEFAULT_ESSENTIAL_FREE_PARTS).toEqual(["1-essential"])
        expect(policy.essentialFreePartsOf({})).toEqual(["1-essential"])
    })

    it("takes the app's setting over the default, even an empty one", async () => {
        const policy = await build()
        expect(policy.essentialFreePartsOf({ essentialFreeParts: ["1-essential", "2-source"] })).toEqual([
            "1-essential",
            "2-source",
        ])
        expect(policy.essentialFreePartsOf({ essentialFreeParts: [] })).toEqual([])
    })

    it("opens every part with Premium and the free parts without", async () => {
        const policy = await build()
        const free = policy.essentialFreePartsOf({})
        expect(policy.openEssentialPartsOf(free, true)).toEqual([
            "1-essential",
            "2-source",
            "3-scenarios",
            "4-apply",
            "5-patterns",
        ])
        expect(policy.openEssentialPartsOf(free, false)).toEqual(["1-essential"])
        expect(policy.lockedEssentialPartsOf(policy.openEssentialPartsOf(free, false))).toEqual([
            "2-source",
            "3-scenarios",
            "4-apply",
            "5-patterns",
        ])
        expect(policy.lockedEssentialPartsOf(policy.openEssentialPartsOf(free, true))).toEqual([])
    })
})

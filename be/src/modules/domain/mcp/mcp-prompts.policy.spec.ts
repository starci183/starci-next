import { Test } from "@nestjs/testing"
import { explainInvariantPrompt, fixScenarioPrompt, whyScenarioRedPrompt } from "./mcp-prompts.policy"

const POLICY: unique symbol = Symbol("spec.mcp-prompts-policy")
const policy = { explainInvariantPrompt, fixScenarioPrompt, whyScenarioRedPrompt }

const build = async (): Promise<typeof policy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    return moduleRef.get(POLICY)
}

describe("mcp prompts policy", () => {
    it("opens every prompt with the language to answer in", async () => {
        const prompts = await build()

        expect(prompts.fixScenarioPrompt("vi", "outbox", "crash").split("\n")[0]).toBe("Respond in Vietnamese.")
        expect(prompts.explainInvariantPrompt("en", "outbox", "one-effect").split("\n")[0]).toBe("Respond in English.")
        expect(prompts.whyScenarioRedPrompt("en", "outbox", "crash").split("\n")[0]).toBe("Respond in English.")
    })

    it("walks fix_scenario through four steps naming the lesson and scenario in the tool calls", async () => {
        const text = (await build()).fixScenarioPrompt("en", "outbox", "crash-after-debit")

        expect(text).toContain('fix the scenario "crash-after-debit" of the lesson "outbox"')
        expect(text).toContain('my_runs(lesson="outbox")')
        expect(text).toContain('request_run(lesson="outbox", scenario="crash-after-debit")')
        for (const step of ["1. Diagnose", "2. Explain the invariant", "3. Propose a change", "4. Check"])
            expect(text).toContain(step)
    })

    it("closes every prompt with the ground rules that keep hidden tests out of reach", async () => {
        const prompts = await build()
        const texts = [
            prompts.fixScenarioPrompt("vi", "outbox", "crash"),
            prompts.explainInvariantPrompt("vi", "outbox", "one-effect"),
            prompts.whyScenarioRedPrompt("vi", "outbox", "crash"),
        ]

        for (const text of texts) {
            expect(text).toContain("Rules:")
            expect(text).toContain("Hidden tests, answer keys")
            expect(text.trimEnd().endsWith("the learner confirms the command on their own machine.")).toBe(true)
        }
    })

    it("names the asked invariant and the red scenario in their prompts", async () => {
        const prompts = await build()

        expect(prompts.explainInvariantPrompt("en", "outbox", "one-effect")).toContain(
            'Explain where the law "one-effect" of the lesson "outbox" lives in the code.',
        )
        const why = prompts.whyScenarioRedPrompt("en", "outbox", "crash")
        expect(why).toContain('Why is the scenario "crash" of the lesson "outbox" red on my machine?')
        expect(why).toContain("Change nothing")
    })
})

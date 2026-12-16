import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { PromptCli } from "./prompt.cli"

describe("PromptCli", () => {
    it("delegates printing the lesson prompt to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [PromptCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(PromptCli)

        await expect(
            command.run(["outbox"], { scenario: command.parseScenario("dup") }),
        ).resolves.toBeUndefined()
        expect(relay.prompt).toHaveBeenCalledWith("outbox", "dup")
    })
})

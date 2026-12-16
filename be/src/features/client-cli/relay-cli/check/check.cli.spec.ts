import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { CheckCli } from "./check.cli"

describe("CheckCli", () => {
    it("delegates checking a lesson to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [CheckCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(CheckCli)

        await expect(
            command.run(["outbox"], { scenario: command.parseScenario("dup"), yes: command.parseYes() }),
        ).resolves.toBeUndefined()
        expect(relay.lessonRun).toHaveBeenCalledWith("outbox", { scenario: "dup", guards: [], yes: true }, true)
    })
})

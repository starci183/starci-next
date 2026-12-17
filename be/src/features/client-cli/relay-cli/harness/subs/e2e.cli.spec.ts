import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { HarnessE2eCli } from "./e2e.cli"

describe("HarnessE2eCli", () => {
    it("delegates the optional build and flags to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [HarnessE2eCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(HarnessE2eCli)

        await expect(
            command.run(["agent-cli"], {
                stage: command.parseStage("2"),
                install: command.parseInstall(),
                yes: command.parseYes(),
            }),
        ).resolves.toBeUndefined()
        expect(relay.harnessE2e).toHaveBeenCalledWith("agent-cli", { stage: "2", install: true, yes: true })
    })
})

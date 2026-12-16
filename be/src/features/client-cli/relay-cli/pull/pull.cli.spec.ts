import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { PullCli } from "./pull.cli"

describe("PullCli", () => {
    it("delegates pulling a lesson to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [PullCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(PullCli)

        await expect(
            command.run(["outbox"], { lang: command.parseLang("typescript"), bugs: command.parseBugs() }),
        ).resolves.toBeUndefined()
        expect(relay.pull).toHaveBeenCalledWith("outbox", "typescript", true)
    })
})

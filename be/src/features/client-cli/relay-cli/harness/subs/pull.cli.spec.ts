import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { HarnessPullCli } from "./pull.cli"

describe("HarnessPullCli", () => {
    it("delegates the build id to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [HarnessPullCli] })
            .useMocker(() => relay)
            .compile()

        await expect(moduleRef.get(HarnessPullCli).run(["agent-cli"])).resolves.toBeUndefined()
        expect(relay.harnessPull).toHaveBeenCalledWith("agent-cli")
    })
})

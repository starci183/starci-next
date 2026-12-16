import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { DownCli } from "./down.cli"

describe("DownCli", () => {
    it("delegates compose down to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [DownCli] })
            .useMocker(() => relay)
            .compile()

        await expect(moduleRef.get(DownCli).run()).resolves.toBeUndefined()
        expect(relay.compose).toHaveBeenCalledWith("down")
    })
})

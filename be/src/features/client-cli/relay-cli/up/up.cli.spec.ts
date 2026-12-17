import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { UpCli } from "./up.cli"

describe("UpCli", () => {
    it("delegates compose up to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [UpCli] })
            .useMocker(() => relay)
            .compile()

        await expect(moduleRef.get(UpCli).run()).resolves.toBeUndefined()
        expect(relay.compose).toHaveBeenCalledWith("up")
    })
})

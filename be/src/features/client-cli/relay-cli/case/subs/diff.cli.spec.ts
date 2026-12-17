import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { CaseDiffCli } from "./diff.cli"

describe("CaseDiffCli", () => {
    it("delegates the case id to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [CaseDiffCli] })
            .useMocker(() => relay)
            .compile()

        await expect(moduleRef.get(CaseDiffCli).run(["case-1"])).resolves.toBeUndefined()
        expect(relay.caseDiff).toHaveBeenCalledWith("case-1")
    })
})

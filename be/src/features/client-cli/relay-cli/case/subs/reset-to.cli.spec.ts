import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { CaseResetToCli } from "./reset-to.cli"

describe("CaseResetToCli", () => {
    it("delegates resetting to the case id to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [CaseResetToCli] })
            .useMocker(() => relay)
            .compile()

        await expect(moduleRef.get(CaseResetToCli).run(["case-1"])).resolves.toBeUndefined()
        expect(relay.caseResetTo).toHaveBeenCalledWith("case-1")
    })
})

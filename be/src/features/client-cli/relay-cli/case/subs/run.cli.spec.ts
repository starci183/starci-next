import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { CaseRunCli } from "./run.cli"

describe("CaseRunCli", () => {
    it("delegates running the case id to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [CaseRunCli] })
            .useMocker(() => relay)
            .compile()

        await expect(moduleRef.get(CaseRunCli).run(["case-1"])).resolves.toBeUndefined()
        expect(relay.caseRun).toHaveBeenCalledWith("case-1")
    })
})

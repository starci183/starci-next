import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { CaseListCli } from "./list.cli"

describe("CaseListCli", () => {
    it("delegates listing cases to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [CaseListCli] })
            .useMocker(() => relay)
            .compile()

        await expect(moduleRef.get(CaseListCli).run()).resolves.toBeUndefined()
        expect(relay.caseList).toHaveBeenCalledTimes(1)
    })
})

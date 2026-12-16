import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { HarnessCiReportCli } from "./ci-report.cli"

describe("HarnessCiReportCli", () => {
    it("delegates the report path and stage to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [HarnessCiReportCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(HarnessCiReportCli)

        await expect(
            command.run([], { report: command.parseReport("r.xml"), stage: command.parseStage("s1") }),
        ).resolves.toBeUndefined()
        expect(relay.harnessCiReport).toHaveBeenCalledWith({ report: "r.xml", stage: "s1" })
    })
})

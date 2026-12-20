import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { CiReportCli } from "./ci-report.cli"

describe("CiReportCli", () => {
    it("delegates reporting flags to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [CiReportCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(CiReportCli)

        await expect(
            command.run([], {
                reports: command.parseReports("reports"),
                e2e: command.parseE2e(),
                wait: command.parseWait("45"),
            }),
        ).resolves.toBeUndefined()
        expect(relay.ciReport).toHaveBeenCalledWith({ reports: "reports", e2e: true, wait: "45" })
    })
})

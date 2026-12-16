import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { LabStartCli } from "./start.cli"

describe("LabStartCli", () => {
    it("delegates starting a lab to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [LabStartCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(LabStartCli)

        await expect(
            command.run(["shop/oversell"], { dir: command.parseDir("./lab"), autoConfirm: command.parseAutoConfirm() }),
        ).resolves.toBeUndefined()
        expect(relay.labStart).toHaveBeenCalledWith("shop/oversell", { dir: "./lab", autoConfirm: true })
    })
})

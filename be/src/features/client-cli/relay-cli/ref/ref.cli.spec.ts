import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import type { RelayClientPort } from "@modules/integrations/relay-client"
import { RefCli } from "./ref.cli"

describe("RefCli", () => {
    it("delegates fetching the reference repository to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [RefCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(RefCli)

        await expect(
            command.run(["outbox"], { lang: command.parseLang("typescript"), dir: command.parseDir("./ref") }),
        ).resolves.toBeUndefined()
        expect(relay.ref).toHaveBeenCalledWith("outbox", "typescript", "./ref")
    })
})

import { Test } from "@nestjs/testing"
import { LabCli } from "./lab.cli"

describe("LabCli", () => {
    it("shows the help of the group when no sub-command is named", async () => {
        const moduleRef = await Test.createTestingModule({ providers: [LabCli] }).compile()
        const group = moduleRef.get(LabCli)
        const help = jest.fn().mockResolvedValue(undefined)
        Object.defineProperty(group, "command", { value: { help } })

        await expect(group.run()).resolves.toBeUndefined()
        expect(help).toHaveBeenCalledTimes(1)
    })
})

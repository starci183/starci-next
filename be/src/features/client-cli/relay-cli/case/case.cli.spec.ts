import { Test } from "@nestjs/testing"
import { CaseCli } from "./case.cli"

describe("CaseCli", () => {
    it("shows the help of the group when no sub-command is named", async () => {
        const moduleRef = await Test.createTestingModule({ providers: [CaseCli] }).compile()
        const group = moduleRef.get(CaseCli)
        const help = jest.fn().mockResolvedValue(undefined)
        Object.defineProperty(group, "command", { value: { help } })

        await expect(group.run()).resolves.toBeUndefined()
        expect(help).toHaveBeenCalledTimes(1)
    })
})

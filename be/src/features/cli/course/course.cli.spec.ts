import { Test } from "@nestjs/testing"
import { CourseCli } from "./course.cli"

describe("CourseCli", () => {
    it("shows the help of the group, and runs nothing else, when no sub-command is named", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [CourseCli],
        }).compile()
        const group = moduleRef.get(CourseCli)
        const help = jest.fn()
        Object.defineProperty(group, "command", { value: { help } })

        await expect(Promise.resolve(group.run())).resolves.toBeUndefined()

        expect(help).toHaveBeenCalledTimes(1)
    })
})

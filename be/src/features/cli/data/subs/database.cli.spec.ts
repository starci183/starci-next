import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { SeedDoorService } from "@modules/integrations/seed"
import { DataDatabaseCli } from "./database.cli"

const build = async () => {
    const door = mock<SeedDoorService>()
    const moduleRef = await Test.createTestingModule({
        providers: [DataDatabaseCli, { provide: SeedDoorService, useValue: door }],
    }).compile()
    return { command: moduleRef.get(DataDatabaseCli), door }
}

describe("DataDatabaseCli", () => {
    afterEach(() => {
        process.exitCode = undefined
    })

    it("serves the verb it was given over stdin and stdout, once, through the CLI door", async () => {
        const { command, door } = await build()
        door.serveCli.mockImplementation(() => {
            process.exitCode = 2
            return Promise.resolve()
        })

        await command.run(["import", '{"dryRun":true,"mode":"merge"}'])

        expect(process.exitCode).toBe(2)
        expect(door.serveCli).toHaveBeenCalledWith(["import", '{"dryRun":true,"mode":"merge"}'])
        expect(door.serveCli).toHaveBeenCalledTimes(1)
    })
})

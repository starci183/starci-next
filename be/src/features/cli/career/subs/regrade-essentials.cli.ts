import { CommandRunner, SubCommand } from "nest-commander"
import { EssentialsRegradeService } from "@modules/domain/career"

@SubCommand({
    name: "regrade-essentials",
    description:
        "Grade every practising Essentials item again, for the items made while their lesson could not be read",
})
/**
 * `cli career regrade-essentials`: run it after `cli lessons announce-catalog` and `cli lessons announce-progress` were consumed. It
 * may run any number of times: an item whose grade would not change is not written.
 */
export class RegradeEssentialsCli extends CommandRunner {
    constructor(private readonly regrades: EssentialsRegradeService) {
        super()
    }

    /** Grades the practising items. */
    async run(): Promise<void> {
        await this.regrades.regradeAll()
    }
}

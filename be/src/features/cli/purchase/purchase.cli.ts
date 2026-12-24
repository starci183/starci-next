import { Command, CommandRunner } from "nest-commander"
import { ReleasePaymentCli } from "./subs/release-payment.cli"

@Command({
    name: "purchase",
    description: "Premium purchases an operator settles by hand",
    subCommands: [ReleasePaymentCli],
})
/** `cli purchase`: the purchase group; its command is the sub-command (`cli purchase release-payment`). */
export class PurchaseCli extends CommandRunner {
    /** Without a sub-command the group shows its help. */
    run(): Promise<void> {
        return this.command.help()
    }
}

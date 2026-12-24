import { CommandRunner, Option, SubCommand } from "nest-commander"
import { PurchaseSettlementService, type HeldPayment } from "@modules/domain/purchase"

/** The options of `cli purchase release-payment`: the three facts the `purchase.payment_held` alert names. */
export interface ReleasePaymentOptions {
    /** The rail the payment came in on. */
    readonly rail: HeldPayment["rail"]
    /** The order code the payment names. */
    readonly order: string
    /** The provider's reference of the payment. */
    readonly payment: string
}

@SubCommand({
    name: "release-payment",
    description: "Settle a payment held because its order carries a void no payment matched",
})
/**
 * `cli purchase release-payment --rail sepay|payos --order <code> --payment <reference>`: grants the Premium of a held payment.
 * Run it only after the provider's own records show that the void meant another payment; otherwise pay the money back.
 */
export class ReleasePaymentCli extends CommandRunner {
    constructor(private readonly settlement: PurchaseSettlementService) {
        super()
    }

    /** `--rail <rail>`: `sepay` or `payos`. */
    @Option({ flags: "--rail <rail>", description: "sepay or payos", choices: ["sepay", "payos"], required: true })
    parseRail(value: HeldPayment["rail"]): HeldPayment["rail"] {
        return value
    }

    /** `--order <code>`: the order code of the alert. */
    @Option({ flags: "--order <code>", description: "The order code the alert names", required: true })
    parseOrder(value: string): string {
        return value
    }

    /** `--payment <reference>`: the provider's reference of the alert. */
    @Option({ flags: "--payment <reference>", description: "The provider reference the alert names", required: true })
    parsePayment(value: string): string {
        return value
    }

    /** Releases the held payment. */
    async run(_passed: Array<string>, options: ReleasePaymentOptions): Promise<void> {
        await this.settlement.release({
            rail: options.rail,
            orderCode: options.order,
            providerRef: options.payment,
        })
    }
}

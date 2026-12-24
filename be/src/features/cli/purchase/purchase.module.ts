import { Module } from "@nestjs/common"
import { PurchaseCli } from "./purchase.cli"
import { ConfigurableModuleClass } from "./purchase.module-definition"
import { ReleasePaymentCli } from "./subs/release-payment.cli"

@Module({ providers: [PurchaseCli, ReleasePaymentCli] })
/** The purchase group: its command and its sub-command; the work itself is the purchase capability's settlement. */
export class PurchaseCliModule extends ConfigurableModuleClass {}

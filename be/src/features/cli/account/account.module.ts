import { Module } from "@nestjs/common"
import { AccountCli } from "./account.cli"
import { ConfigurableModuleClass } from "./account.module-definition"
import { AnnounceDisabledAccountsCli } from "./subs/announce-disabled.cli"

@Module({ providers: [AccountCli, AnnounceDisabledAccountsCli] })
/** The account group: its command and its sub-command; the work itself is the account standing capability's. */
export class AccountCliModule extends ConfigurableModuleClass {}

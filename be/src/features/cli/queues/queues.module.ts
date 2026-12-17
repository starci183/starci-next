import { Module } from "@nestjs/common"
import { ConfigurableModuleClass } from "./queues.module-definition"
import { QueuesCli } from "./queues.cli"
import { QueuesPruneCli } from "./subs/prune.cli"
import { QueuesResumeCli } from "./subs/resume.cli"

@Module({
    providers: [QueuesCli, QueuesPruneCli, QueuesResumeCli],
})
/** The `queues` CLI command group. */
export class QueuesModule extends ConfigurableModuleClass {}

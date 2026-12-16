import { Module } from "@nestjs/common"
import { ProjectProbeSinkService } from "@modules/domain/project"
import { ConfigurableModuleClass } from "./probe-sink-http.module-definition"
import { ProbeSinkWebhook } from "./probe-sink.webhook"

/** The domain method that validates the capability sink id and accepts the probe event. */
export const webhookVerifiers: ReadonlyArray<ProjectProbeSinkService["deliver"]> = [
    ProjectProbeSinkService.prototype.deliver,
] as const

@Module({ controllers: [ProbeSinkWebhook] })
/** The HTTP transport of the server probes' sink: the door a learner's app delivers its events to; the sink comes from the project capability. */
export class ProbeSinkHttpModule extends ConfigurableModuleClass {}

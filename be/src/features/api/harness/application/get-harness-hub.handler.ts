import { QueryHandler } from "@nestjs/cqrs"
import { HarnessViewerService, type HarnessHubView } from "@modules/domain/harness"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetHarnessHubQuery } from "./get-harness-hub.query"

@QueryHandler(GetHarnessHubQuery)
/** Reads the hub of /harness with its three parts and learner counts. */
export class GetHarnessHubHandler extends ICQRSHandler<GetHarnessHubQuery, HarnessHubView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly viewer: HarnessViewerService,
    ) {
        super(logger)
    }

    protected override process(query: GetHarnessHubQuery): Promise<HarnessHubView> {
        return this.viewer.hub(query.params.request)
    }
}

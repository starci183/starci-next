import { QueryHandler } from "@nestjs/cqrs"
import { HarnessViewerService, type HarnessGuideView } from "@modules/domain/harness"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetHarnessGuideQuery } from "./get-harness-guide.query"

@QueryHandler(GetHarnessGuideQuery)
/** Reads one guide with its sections and probe results. */
export class GetHarnessGuideHandler extends ICQRSHandler<GetHarnessGuideQuery, HarnessGuideView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly viewer: HarnessViewerService,
    ) {
        super(logger)
    }

    protected override process(query: GetHarnessGuideQuery): Promise<HarnessGuideView> {
        return this.viewer.guide(query.params.request)
    }
}

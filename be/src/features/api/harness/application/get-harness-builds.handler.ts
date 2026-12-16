import { QueryHandler } from "@nestjs/cqrs"
import { HarnessViewerService, type HarnessBuildSummaryView } from "@modules/domain/harness"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetHarnessBuildsQuery } from "./get-harness-builds.query"

@QueryHandler(GetHarnessBuildsQuery)
/** Reads the builds with the progress of each. */
export class GetHarnessBuildsHandler extends ICQRSHandler<
    GetHarnessBuildsQuery,
    ReadonlyArray<HarnessBuildSummaryView>
> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly viewer: HarnessViewerService,
    ) {
        super(logger)
    }

    protected override process(query: GetHarnessBuildsQuery): Promise<ReadonlyArray<HarnessBuildSummaryView>> {
        return this.viewer.builds(query.params.request)
    }
}

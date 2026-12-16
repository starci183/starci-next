import { QueryHandler } from "@nestjs/cqrs"
import { HarnessViewerService, type HarnessBuildView } from "@modules/domain/harness"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetHarnessBuildQuery } from "./get-harness-build.query"

@QueryHandler(GetHarnessBuildQuery)
/** Reads one build with its stages, steps and e2e states. */
export class GetHarnessBuildHandler extends ICQRSHandler<GetHarnessBuildQuery, HarnessBuildView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly viewer: HarnessViewerService,
    ) {
        super(logger)
    }

    protected override process(query: GetHarnessBuildQuery): Promise<HarnessBuildView> {
        return this.viewer.build(query.params.request)
    }
}

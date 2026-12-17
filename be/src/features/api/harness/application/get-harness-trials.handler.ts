import { QueryHandler } from "@nestjs/cqrs"
import { HarnessViewerService, type HarnessTrapView } from "@modules/domain/harness"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetHarnessTrialsQuery } from "./get-harness-trials.query"

@QueryHandler(GetHarnessTrialsQuery)
/** Reads the trial traps with the newest result of each. */
export class GetHarnessTrialsHandler extends ICQRSHandler<GetHarnessTrialsQuery, ReadonlyArray<HarnessTrapView>> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly viewer: HarnessViewerService,
    ) {
        super(logger)
    }

    protected override process(query: GetHarnessTrialsQuery): Promise<ReadonlyArray<HarnessTrapView>> {
        return this.viewer.trials({
            learnerId: query.params.principal.id,
            locale: query.params.request.locale,
            tool: query.params.request.tool,
        })
    }
}

import { QueryHandler } from "@nestjs/cqrs"
import { RelayFeedService, type RelayHarnessPack } from "@modules/domain/relay"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetHarnessPackQuery } from "./get-harness-pack.query"

@QueryHandler(GetHarnessPackQuery)
/** Answers the tarball of a live harness pack (build source, doctor probes or trap) through the relay feed; never a hidden file. */
export class GetHarnessPackHandler extends ICQRSHandler<GetHarnessPackQuery, RelayHarnessPack> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly feed: RelayFeedService,
    ) {
        super(logger)
    }

    protected override process(query: GetHarnessPackQuery): Promise<RelayHarnessPack> {
        return this.feed.harnessPack(query.params.request.kind, query.params.request.key)
    }
}

import { QueryHandler } from "@nestjs/cqrs"
import { ProfileService, type AccountNameView } from "@modules/domain/profile"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetReviewerNamesQuery } from "./get-reviewer-names.query"

@QueryHandler(GetReviewerNamesQuery)
/** Hands the message to the profile capability, which authorizes and reads. */
export class GetReviewerNamesHandler extends ICQRSHandler<GetReviewerNamesQuery, ReadonlyArray<AccountNameView>> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly profiles: ProfileService,
    ) {
        super(logger)
    }

    protected override process(query: GetReviewerNamesQuery): Promise<ReadonlyArray<AccountNameView>> {
        return this.profiles.names(query.params.request)
    }
}

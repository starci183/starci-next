import { QueryHandler } from "@nestjs/cqrs"
import { ResetLinkService } from "@modules/domain/identity"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetResetLinkUsableQuery } from "./get-reset-link-usable.query"

@QueryHandler(GetResetLinkUsableQuery)
/** Answers whether an emailed reset link can still be spent, and nothing about the account behind it. */
export class GetResetLinkUsableHandler extends ICQRSHandler<GetResetLinkUsableQuery, boolean> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly links: ResetLinkService,
    ) {
        super(logger)
    }

    protected override process(query: GetResetLinkUsableQuery): Promise<boolean> {
        return this.links.isUsable(query.params.request.token)
    }
}

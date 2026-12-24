import { Query } from "@nestjs/cqrs"
import type { AccountNameView } from "@modules/domain/profile"
import type { ExecuteParams } from "@modules/platform/cqrs"
import type { GetReviewerNamesRequest } from "./get-reviewer-names.contracts"

/** Asks for the names behind some reviewer accounts. */
export class GetReviewerNamesQuery extends Query<ReadonlyArray<AccountNameView>> {
    constructor(readonly params: ExecuteParams<GetReviewerNamesRequest>) {
        super()
    }
}

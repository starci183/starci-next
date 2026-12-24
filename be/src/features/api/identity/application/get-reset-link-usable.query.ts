import { Query } from "@nestjs/cqrs"
import type { PublicExecuteParams } from "@modules/platform/cqrs"
import type { GetResetLinkUsableRequest } from "./get-reset-link-usable.contracts"

/** Asks whether an emailed reset link can still be spent. */
export class GetResetLinkUsableQuery extends Query<boolean> {
    constructor(readonly params: PublicExecuteParams<GetResetLinkUsableRequest>) {
        super()
    }
}

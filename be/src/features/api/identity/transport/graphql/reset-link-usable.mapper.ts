import type { PublicExecuteParams } from "@modules/platform/cqrs"
import type { GetResetLinkUsableRequest } from "../../application/get-reset-link-usable.contracts"
import type { ResetLinkInput } from "./dto/reset-link.input"

/** Maps the token of the link to the message params; no caller is identified. */
export const toGetResetLinkUsableParams = (input: ResetLinkInput): PublicExecuteParams<GetResetLinkUsableRequest> => ({
    request: { token: input.token },
})

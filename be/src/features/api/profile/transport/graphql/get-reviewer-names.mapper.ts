import type { IdentityPrincipal } from "@modules/domain/identity"
import type { AccountNameView } from "@modules/domain/profile"
import type { ExecuteParams } from "@modules/platform/cqrs"
import type { GetReviewerNamesRequest } from "../../application/get-reviewer-names.contracts"
import type { ReviewerNameType } from "./dto/reviewer-name.type"
import type { ReviewerNamesInput } from "./dto/reviewer-names.input"

/** Maps the input and the session to the message params. */
export const toGetReviewerNamesParams = (
    identity: IdentityPrincipal,
    input: ReviewerNamesInput,
): ExecuteParams<GetReviewerNamesRequest> => ({
    request: { roles: identity.roles, accountIds: input.accountIds },
    principal: { id: identity.subject, role: "authenticated" },
})

/** Maps the answer to its GraphQL type. */
export const toGetReviewerNamesType = (view: ReadonlyArray<AccountNameView>): Array<ReviewerNameType> => [...view]

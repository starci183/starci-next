import { gql, type ApolloClient, type TypedDocumentNode } from "@apollo/client"
import { createApolloClient } from "../clients"
import type { ReviewerNamesInput, ReviewerNamesQuery, ReviewerNamesQueryVariables } from "../__generated__/graphql"
import type { InputVariables, QueryParams } from "../types"

const query1: TypedDocumentNode<ReviewerNamesQuery, ReviewerNamesQueryVariables> = gql`
    query ReviewerNames($input: ReviewerNamesInput!) {
        reviewerNames(input: $input) {
            accountId
            displayName
        }
    }
`

/** Reads the names behind reviewer accounts, one read for all of them (the teacher only). */
export const queryReviewerNames = async ({
    request,
    signal,
}: QueryParams<ReviewerNamesInput>): Promise<ApolloClient.QueryResult<ReviewerNamesQuery>> => {
    const variables: InputVariables<ReviewerNamesInput> = { input: request }
    return createApolloClient({ signal }).query({ query: query1, variables })
}

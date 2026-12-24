import { gql, type ApolloClient, type TypedDocumentNode } from "@apollo/client"
import { createApolloClient } from "../clients"
import type { ResetLinkUsableQuery, ResetLinkUsableQueryVariables } from "../__generated__/graphql"

type Document = TypedDocumentNode<ResetLinkUsableQuery, ResetLinkUsableQueryVariables>

const query1: Document = gql`
    query ResetLinkUsable($input: ResetLinkInput!) {
        resetLinkUsable(input: $input)
    }
`

/** What the read takes: the token of the emailed link and the abort signal SWR hands the fetcher. */
interface QueryResetLinkUsableParams {
    readonly token: string
    readonly signal?: AbortSignal | undefined
}

/** Reads whether an emailed reset link can still be spent; it spends nothing and names no account. */
export const queryResetLinkUsable = async ({
    token,
    signal,
}: QueryResetLinkUsableParams): Promise<ApolloClient.QueryResult<ResetLinkUsableQuery>> =>
    createApolloClient({ signal }).query({ query: query1, variables: { input: { token } }, fetchPolicy: "no-cache" })

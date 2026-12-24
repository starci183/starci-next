import { gql, type ApolloClient, type TypedDocumentNode } from "@apollo/client"
import { createApolloClient } from "../clients"
import type { RelayDeviceAllowanceQuery, RelayDeviceAllowanceQueryVariables } from "../__generated__/graphql"

type Document = TypedDocumentNode<RelayDeviceAllowanceQuery, RelayDeviceAllowanceQueryVariables>

const query1: Document = gql`
    query RelayDeviceAllowance {
        relayDeviceAllowance {
            deviceLimit
            premiumDeviceLimit
        }
    }
`

/** What the read takes: the abort signal SWR hands the fetcher. */
interface QueryRelayDeviceAllowanceParams {
    readonly signal?: AbortSignal | undefined
}

/** Reads how many devices the signed-in learner may pair, and how many Premium holds. */
export const queryRelayDeviceAllowance = async ({ signal }: QueryRelayDeviceAllowanceParams = {}): Promise<
    ApolloClient.QueryResult<RelayDeviceAllowanceQuery>
> => createApolloClient({ signal }).query({ query: query1, fetchPolicy: "no-cache" })

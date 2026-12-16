import { gql, type ApolloClient, type TypedDocumentNode } from "@apollo/client"
import { createApolloClient } from "../clients"
import type {
    CourseCaseTraceInput,
    CourseCaseTraceQuery,
    CourseCaseTraceQueryVariables,
} from "../__generated__/graphql"
import type { InputVariables, QueryParams } from "../types"

/**
 * The timeline of the newest red run of one case ("What just happened"), its own query (owner 2026-11-28): the lesson query stands at the
 * API's field cap (GRAPHQL_FIELDS_MAX 300), and the timeline belongs to a run, not to the record. Null when the machine uploaded none.
 */
const query1: TypedDocumentNode<CourseCaseTraceQuery, CourseCaseTraceQueryVariables> = gql`
    query CourseCaseTrace($input: CourseCaseTraceInput!) {
        courseCaseTrace(input: $input) {
            caseId
            ranAt
            events {
                atMs
                service
                kind
                text
                amount
                status
                failed
            }
        }
    }
`

/** Reads the timeline of the newest red run of one case (the back end `courseCaseTrace` query). */
export const queryCourseCaseTrace = async ({
    request,
    signal,
}: QueryParams<CourseCaseTraceInput>): Promise<ApolloClient.QueryResult<CourseCaseTraceQuery>> => {
    const variables: InputVariables<CourseCaseTraceInput> = { input: request }
    return createApolloClient({ signal }).query({ query: query1, variables, fetchPolicy: "no-cache" })
}

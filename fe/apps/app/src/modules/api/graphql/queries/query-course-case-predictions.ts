import { gql, type ApolloClient, type TypedDocumentNode } from "@apollo/client"
import { createApolloClient } from "../clients"
import type {
    CourseCasePredictionsQuery,
    CourseCasePredictionsQueryVariables,
    CourseLessonInput,
} from "../__generated__/graphql"
import type { InputVariables, QueryParams } from "../types"

const query1: TypedDocumentNode<CourseCasePredictionsQuery, CourseCasePredictionsQueryVariables> = gql`
    query CourseCasePredictions($input: CourseLessonInput!) {
        courseCasePredictions(input: $input) {
            predictions {
                caseId
                question
                options {
                    id
                    text
                }
                chosen
                skipped
                revealed
                answer
                why
            }
        }
    }
`

/** Reads the prediction question of every case of one lab that asks one, with what the learner chose (the back end `courseCasePredictions` query). */
export const queryCourseCasePredictions = async ({
    request,
    signal,
}: QueryParams<CourseLessonInput>): Promise<ApolloClient.QueryResult<CourseCasePredictionsQuery>> => {
    const variables: InputVariables<CourseLessonInput> = { input: request }
    return createApolloClient({ signal }).query({ query: query1, variables, fetchPolicy: "no-cache" })
}

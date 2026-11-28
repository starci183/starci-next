import { gql, type ApolloClient, type TypedDocumentNode } from "@apollo/client"
import { createApolloClient } from "../clients"
import type {
    PredictCourseCaseInput,
    PredictCourseCaseMutation,
    PredictCourseCaseMutationVariables,
} from "../__generated__/graphql"
import type { InputVariables } from "../types"

const mutation1: TypedDocumentNode<PredictCourseCaseMutation, PredictCourseCaseMutationVariables> = gql`
    mutation PredictCourseCase($input: PredictCourseCaseInput!) {
        predictCourseCase(input: $input) {
            caseId
            chosen
        }
    }
`

/** Params of {@link mutatePredictCourseCase}. */
interface MutatePredictCourseCaseParams {
    readonly request: PredictCourseCaseInput
    readonly signal?: AbortSignal | undefined
}

/** Stores what the learner predicted for a case before its first run, or that they skipped the question (the back end `predictCourseCase` mutation). */
export const mutatePredictCourseCase = async ({
    request,
    signal,
}: MutatePredictCourseCaseParams): Promise<ApolloClient.MutateResult<PredictCourseCaseMutation>> => {
    const variables: InputVariables<PredictCourseCaseInput> = { input: request }
    return createApolloClient({ signal }).mutate({ mutation: mutation1, variables })
}

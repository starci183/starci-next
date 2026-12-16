import { gql, type ApolloClient, type TypedDocumentNode } from "@apollo/client"
import { createApolloClient } from "../clients"
import type { CourseConceptGraphQuery, CourseConceptGraphQueryVariables } from "../__generated__/graphql"

const query1: TypedDocumentNode<CourseConceptGraphQuery, CourseConceptGraphQueryVariables> = gql`
    query CourseConceptGraph {
        courseConceptGraph {
            clusters {
                id
                free
                name {
                    vi
                    en
                }
            }
            nodes {
                id
                term
                kind
                clusterId
                summary
                requires
                lessonId
                courseId
                available
            }
        }
    }
`

type QueryCourseConceptGraph = { readonly signal?: AbortSignal | undefined }

/**
 * Reads the Essentials concept graph (the back end `courseConceptGraph` query): its clusters in drawing order and its bubbles in teaching
 * order, each joined to its lesson, its course and whether its lab is live. COURSE_CONCEPT_GRAPH_NOT_FOUND while no graph is live.
 */
export const queryCourseConceptGraph = async ({ signal }: QueryCourseConceptGraph = {}): Promise<
    ApolloClient.QueryResult<CourseConceptGraphQuery>
> => createApolloClient({ signal }).query({ query: query1, fetchPolicy: "no-cache" })

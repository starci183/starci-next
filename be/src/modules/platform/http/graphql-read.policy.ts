import { isRecord } from "@modules/platform/primitives"
import type { HttpRequest } from "./http.port"

/** One query a service asks another service, with the credential of the person or device it asks for. */
export interface GraphqlRead {
    /** The GraphQL address of the other service. */
    readonly graphqlUrl: string
    /** The query document. */
    readonly query: string
    /** The variables of the query; they travel in the address, so they never hold a secret or a personal fact. */
    readonly variables?: Readonly<Record<string, unknown>>
    /** The bearer credential, sent in a header only. */
    readonly bearer: string
}

/** The HTTP request of a query: method, address and headers. */
export type GraphqlReadRequest = Pick<HttpRequest, "method" | "url" | "headers">

/** Nullable data object of a GraphQL answer. */
export type MaybeGraphqlData = Readonly<Record<string, unknown>> | null

/** Nullable code of a GraphQL refusal. */
export type MaybeGraphqlRefusal = string | null

/** The request of a query. It is a GET, which owes no browser origin; Apollo answers one only when a header no plain form can send is there. */
export const graphqlReadRequestOf = (read: GraphqlRead): GraphqlReadRequest => {
    const search = new URLSearchParams({ query: read.query })
    if (read.variables !== undefined) search.set("variables", JSON.stringify(read.variables))
    return {
        method: "GET",
        url: `${read.graphqlUrl}?${search.toString()}`,
        headers: { authorization: `Bearer ${read.bearer}`, "apollo-require-preflight": "true" },
    }
}

/** The data of a GraphQL answer, or null when the body carries none. */
export const graphqlDataOf = (body: unknown): MaybeGraphqlData => {
    const data = isRecord(body) ? body["data"] : undefined
    return isRecord(data) ? data : null
}

/** The code of the first refusal of a GraphQL answer, or null when it names none. */
export const graphqlRefusalOf = (body: unknown): MaybeGraphqlRefusal => {
    const errors: unknown = isRecord(body) ? body["errors"] : undefined
    const first: unknown = Array.isArray(errors) ? errors[0] : undefined
    const extensions = isRecord(first) ? first["extensions"] : undefined
    const code = isRecord(extensions) ? extensions["code"] : undefined
    return typeof code === "string" ? code : null
}

import { ApolloClient, ApolloLink, InMemoryCache } from "@apollo/client"
import type { ApiService } from "./endpoints"
import { createAttachLocaleLink, createAttachTokenLink, createHttpLink, defaultOptions } from "./links"

/** What a call hands its client: the abort signal SWR gave the fetcher and an optional explicit target service. */
interface CreateApolloClientOptions {
    readonly signal?: AbortSignal | undefined
    readonly service?: ApiService | undefined
    /** A read made as a signed-out reader (a server read for a page head): no session is asked for and no token is sent. */
    readonly isAnonymous?: boolean | undefined
}

/**
 * The one Apollo client of every GraphQL operation: attaches the locale header and Bearer access token, then routes
 * each operation to its owning microservice endpoint (`identity`, `commerce`, `learning`, or `career`). Nothing is
 * cached here (SWR is the only cache), so a client lives for one call and shares no transport state.
 */
export const createApolloClient = ({ signal, service, isAnonymous }: CreateApolloClientOptions = {}): ApolloClient =>
    new ApolloClient({
        link: ApolloLink.from([
            createAttachLocaleLink(),
            ...(isAnonymous === true ? [] : [createAttachTokenLink()]),
            createHttpLink(signal, service),
        ]),
        cache: new InMemoryCache(),
        defaultOptions,
    })

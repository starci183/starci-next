import { HttpLink } from "@apollo/client"
import { serviceForOperation, serviceGraphqlUrl, type ApiService } from "../../../endpoints"

/** The window an operation may take before it is aborted. */
const TIMEOUT_MS = 10_000

/**
 * Terminal link: routes each GraphQL operation to its owning service endpoint (`identity`, `commerce`, `learning`, or `career`),
 * aborted by the caller's signal or after the window. The Bearer access token is attached by the link before it; the refresh cookie
 * is never sent here.
 */
export const createHttpLink = (signal: AbortSignal | undefined, service?: ApiService): HttpLink =>
    new HttpLink({
        uri: (operation) => serviceGraphqlUrl(service ?? serviceForOperation(operation.operationName)),
        credentials: "omit",
        fetchOptions: { signal: signal ?? AbortSignal.timeout(TIMEOUT_MS) },
    })

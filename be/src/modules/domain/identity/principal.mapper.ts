import type { Principal } from "@modules/platform/cqrs"
import type { IdentityPrincipal } from "./identity.contracts"

/** Optional verified identity of a request that may be a guest. */
export type OptionalIdentityPrincipal = IdentityPrincipal | undefined

/** Optional caller principal of a request that may be a guest. */
export type OptionalPrincipal = Principal | undefined

/** The caller of a guest read: the learner's principal, or undefined for a guest. */
export const toOptionalPrincipal = (identity: OptionalIdentityPrincipal): OptionalPrincipal =>
    identity === undefined ? undefined : toPrincipal(identity)

/** Maps the signed-in caller's verified identity to the caller every authenticated message carries. */
export const toPrincipal = (identity: IdentityPrincipal): Principal => ({ id: identity.subject, role: "authenticated" })

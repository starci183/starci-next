// Managed by starci app sync (slot fe.modules.auth.client); do not edit: run "npx starci app sync --execute".
import { createAuthClient } from "@starci/auth/client"
import type { AuthClient, AuthFailure, AuthSession } from "./contracts"
import { identityApiOrigin } from "./origin"

/** The one instance of the front end: the doors of `identity-api`, the access token in its memory, one shared refresh. */
const auth = createAuthClient({ apiOrigin: () => identityApiOrigin() })

const sessionOf = (user: { readonly id: string; readonly email: string } | null): AuthSession | undefined =>
    user === null ? undefined : { userId: user.id, ...(user.email === "" ? {} : { email: user.email }) }

/** The session issuer's client: `@starci/auth/client` behind the `AuthClient` interface. */
export const authClient: AuthClient = {
    session: async () => sessionOf(await auth.user()),
    accessToken: () => auth.accessToken(),
    refreshAccessToken: () => auth.renew(),
    signInWithPassword: async (email, password): Promise<AuthFailure | undefined> => {
        const outcome = await auth.signIn({ email, password })
        return outcome.success ? undefined : { code: outcome.error, kind: outcome.message, message: "" }
    },
    signOut: async () => {
        await auth.signOut()
        return undefined
    },
    onChange: (listener) => auth.subscribe(() => listener(sessionOf(auth.getSnapshot().user))),
}

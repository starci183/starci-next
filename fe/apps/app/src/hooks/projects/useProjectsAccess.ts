"use client"

import { useSession } from "@/hooks/auth"
import { useQueryMyPremiumSwr } from "@/hooks/swr"
import type { DataSlot } from "@/modules/types"

/** Who may use Projects, as one read (true for a Premium subscriber), with the way to read it again. */
export type ProjectsAccess = { readonly slot: DataSlot<boolean>; readonly retry: () => void; readonly error: unknown }

/**
 * The access of the signed-in reader to Projects, from the entitlement door (the one Premium read). Projects are subscription only:
 * a reader without an active term sees the pitch, never a reduced tool. A read that failed says so and offers to read again, so a
 * subscriber is never sold what they already have. The back end refuses the same doors; this only words them.
 */
export const useProjectsAccess = (): ProjectsAccess => {
    const session = useSession()
    const premium = useQueryMyPremiumSwr(session.status === "signed-in")
    const answer = (slot: DataSlot<boolean>): ProjectsAccess => ({
        slot,
        retry: () => void premium.mutate(),
        error: premium.error,
    })
    if (session.status === "signed-out") return answer({ items: false })
    if (premium.data !== undefined) return answer({ items: premium.data.isPremium })
    return answer(premium.error === undefined ? { isLoading: true } : { isError: true })
}

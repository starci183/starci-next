"use client"

import { useLocale } from "next-intl"
import { useSession } from "@/hooks/auth"
import { useQueryMyProfileSwr } from "@/hooks/swr"

/** The signed-in reader as the shell shows them. */
type ViewerIdentity = {
    /** The name they chose, the account email while there is none, nothing before the session is known. */
    readonly name: string | undefined
    /** The picture they uploaded, or undefined while there is none. */
    readonly avatarUrl: string | undefined
}

/** Who the signed-in reader is: the name and the picture of their profile. */
export const useViewerIdentity = (): ViewerIdentity => {
    const session = useSession()
    const profile = useQueryMyProfileSwr(useLocale()).data
    return { name: profile?.displayName ?? session.session?.email, avatarUrl: profile?.avatarUrl ?? undefined }
}

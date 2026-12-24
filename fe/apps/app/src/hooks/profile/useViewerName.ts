"use client"

import { useLocale } from "next-intl"
import { useSession } from "@/hooks/auth"
import { useQueryMyProfileSwr } from "@/hooks/swr"

/** How the signed-in reader is named: the name they chose, the account email while there is none, nothing before the session is known. */
export const useViewerName = (): string | undefined => {
    const session = useSession()
    const profile = useQueryMyProfileSwr(useLocale()).data
    return profile?.displayName ?? session.session?.email
}

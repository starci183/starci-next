"use client"

import { navigation } from "@starci-next/i18n/navigation"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useSession } from "@/hooks/auth"
import { useLocalizedPathname } from "@/hooks/locale"
import { useMutateChooseOutcomePathSwr, useQueryOutcomePathsSwr } from "@/hooks/swr"
import { useSignInModalStore } from "@/hooks/zustand/signInModal"
import { APP_ROUTES, openPathSearch } from "@/modules/routes"
import { isPathNotFound } from "./paths.shared"

/** What the goal screen holds and does while the learner looks at paths and chooses one. */
export type PathChoiceModel = {
    /** The path whose dialog is open; none while the sign-in modal stands in front of it. */
    readonly openId: string | undefined
    /** The path the learner is asked to confirm a switch to. */
    readonly confirmId: string | undefined
    /** The learner follows a path already, so choosing another one is a switch. */
    readonly hasActive: boolean
    readonly isPending: boolean
    /** Why the last choice was refused, in words; empty when nothing was. */
    readonly status: string
    readonly view: (id: string) => void
    readonly viewClose: () => void
    readonly choose: (id: string) => void
    /** Saves the switch being confirmed; rejects when it is refused. */
    readonly confirm: () => Promise<void>
    readonly cancel: () => void
}

/**
 * The work of the goal screen: which path is open, the confirmation before a switch and the save. A saved choice leaves for the
 * hub, where the followed path shows with its next steps; a refused one becomes a sentence in the dialog that asked for it.
 * A guest looks at everything, and choosing asks for sign-in: the open path stands in the address, so the same dialog is there
 * again whether the sign-in ends in place, leaves for Google and comes back, or is closed.
 */
export const usePathChoice = (
    read: ReturnType<typeof useQueryOutcomePathsSwr>,
    initialOpenId: string | undefined,
): PathChoiceModel => {
    const t = useTranslations("app.paths")
    const router = navigation.useRouter()
    const write = useMutateChooseOutcomePathSwr()
    const pathname = useLocalizedPathname()
    const isGuest = useSession().status === "signed-out"
    const isSignInOpen = useSignInModalStore((state) => state.isOpen)
    const openSignInFor = useSignInModalStore((state) => state.openFor)
    const [openId, setOpenId] = useState<string | undefined>(initialOpenId)
    const [confirmId, setConfirmId] = useState<string | undefined>(undefined)
    const [status, setStatus] = useState("")
    const activeId = read.data?.activePathId ?? undefined
    const save = async (pathId: string): Promise<boolean> => {
        setStatus("")
        try {
            await write.trigger({ pathId })
            await read.mutate()
            setOpenId(undefined)
            setConfirmId(undefined)
            router.push(APP_ROUTES.home)
            return true
        } catch (error) {
            setStatus(isPathNotFound(error) ? t("status.notFound") : t("status.failed"))
            return false
        }
    }
    const askSignIn = (pathId: string): void => {
        const search = openPathSearch(pathId)
        router.replace(`${APP_ROUTES.pathsChoose}${search}`, { scroll: false })
        openSignInFor(`${pathname}${search}`)
    }
    return {
        openId: isSignInOpen ? undefined : openId,
        confirmId,
        hasActive: activeId !== undefined,
        isPending: write.isMutating,
        status,
        view: (pathId) => {
            setStatus("")
            setOpenId(pathId)
        },
        viewClose: () => {
            setStatus("")
            setOpenId(undefined)
            if (initialOpenId !== undefined) router.replace(APP_ROUTES.pathsChoose, { scroll: false })
        },
        choose: (pathId) => {
            if (isGuest) {
                askSignIn(pathId)
                return
            }
            if (activeId !== undefined && activeId !== pathId) {
                setOpenId(undefined)
                setConfirmId(pathId)
                return
            }
            void save(pathId)
        },
        confirm: async () => {
            if (confirmId !== undefined && !(await save(confirmId))) throw new Error("path switch refused")
        },
        cancel: () => {
            setStatus("")
            setConfirmId(undefined)
        },
    }
}

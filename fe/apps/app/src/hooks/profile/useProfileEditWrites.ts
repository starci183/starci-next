"use client"

import { navigation } from "@starci-next/i18n/navigation"
import { useTranslations } from "next-intl"
import { profileIssueWordsOf } from "@/hooks/profileWords"
import { useMutateChooseOutcomePathSwr } from "@/hooks/swr"
import { markProfileSaved } from "@/modules/profile-notice"
import { APP_ROUTES } from "@/modules/routes"
import { useRefusalToast } from "@/modules/toast"
import { profileIssueOf } from "./profile.shared"
import type { useProfileIdentity } from "./useProfileIdentity"

/** The goal path as the editor holds it: what was picked, what is stored and how to read it again. */
type GoalChange = {
    readonly draft: string | null | undefined
    readonly active: string | null
    readonly reload: () => Promise<unknown>
}

/** What the writes of the editor work on. */
type ProfileEditWritesInput = {
    readonly identity: ReturnType<typeof useProfileIdentity>
    readonly limits: Parameters<typeof profileIssueWordsOf>[2]
    readonly goal: GoalChange
    readonly closeRemove: () => void
}

/** The commands of the editor. */
type ProfileEditWrites = {
    readonly back: () => void
    readonly save: () => void
    readonly confirmRemove: () => Promise<void>
}

/** Saves the name and the goal, then returns to the profile; removes the avatar. A refusal no field can show is a toast. */
export const useProfileEditWrites = (input: ProfileEditWritesInput): ProfileEditWrites => {
    const t = useTranslations("app.profile")
    const router = navigation.useRouter()
    const { refuse, closeLast } = useRefusalToast()
    const chooseGoal = useMutateChooseOutcomePathSwr()
    const { identity, limits, goal } = input
    const say = (issue: Parameters<typeof profileIssueWordsOf>[1]): void =>
        refuse({ title: profileIssueWordsOf(t, issue, limits) })
    const back = (): void => router.push(APP_ROUTES.profile)
    const save = (): void => {
        closeLast()
        void identity.saveName().then(async (issue) => {
            if (issue !== "none") {
                if (issue !== "name") say(issue)
                return
            }
            if (goal.draft !== undefined && goal.draft !== null && goal.draft !== goal.active) {
                try {
                    await chooseGoal.trigger({ pathId: goal.draft })
                    await goal.reload()
                } catch {
                    say("other")
                    return
                }
            }
            markProfileSaved()
            back()
        })
    }
    const confirmRemove = async (): Promise<void> => {
        closeLast()
        try {
            await identity.removeAvatar()
        } catch (error: unknown) {
            say(profileIssueOf(error))
            throw error
        }
        input.closeRemove()
    }
    return { back, save, confirmRemove }
}

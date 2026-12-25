"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { useSession } from "@/hooks/auth"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useMutateSetCvVisibilitySwr, useQueryMyCvLinkSwr, useQueryOutcomePathsSwr } from "@/hooks/swr"
import { cvLinkOf } from "@/hooks/profileViews"
import { labelsOf, profileIssueWordsOf } from "@/hooks/profileWords"
import type { DataSlot, ProfileCvLinkView, ProfileHubLabels, ProfileIdentityView } from "@/modules/types"
import { useOrigin } from "./useOrigin"
import { useProfileEditWrites } from "./useProfileEditWrites"
import { useProfileIdentity } from "./useProfileIdentity"

type ProfileEditGoalOptionsItem = { readonly id: string; readonly label: string }

/** The goal path field: its words, the paths to pick from and the one chosen now. */
export type ProfileEditGoal = {
    readonly label: string
    readonly hint: string
    readonly placeholder: string
    readonly options: DataSlot<ReadonlyArray<ProfileEditGoalOptionsItem>>
    readonly value: string | null
}

type ProfileEditStateState = {
    readonly isSaving: boolean
    readonly isUploading: boolean
    readonly isRemoving: boolean
    readonly canSave: boolean
    readonly isRemoveOpen: boolean
}

type ProfileEditStateOn = {
    readonly changeName: (value: string) => void
    readonly changeGoal: (value: string | null) => void
    readonly save: () => void
    readonly cancel: () => void
    readonly uploadAvatar: (file: File) => void
    readonly askRemove: () => void
    readonly cancelRemove: () => void
    readonly confirmRemove: () => Promise<void>
    readonly setPublic: (isPublic: boolean) => void
    readonly retry: () => void
}

/** What the editor is drawn from and the commands it sends. */
export type ProfileEditState = {
    readonly pageTitle: string
    readonly labels: ProfileHubLabels
    readonly accept: string
    readonly identity: DataSlot<ProfileIdentityView>
    readonly cvLink: DataSlot<ProfileCvLinkView>
    /** Why the server refused the name; empty when it did not. */
    readonly nameError: string
    /** The identity again for the name section; hidden when the identity failed, so the page draws one failure notice. */
    readonly nameIdentity: DataSlot<ProfileIdentityView>
    readonly goal: ProfileEditGoal
    readonly slotLabels: ReturnType<ReturnType<typeof useSlotLabels>>
    readonly state: ProfileEditStateState
    readonly on: ProfileEditStateOn
}

const DEFAULT_LIMITS = {
    maxBytes: 2 * 1024 * 1024,
    contentTypes: ["image/png", "image/jpeg", "image/webp"],
    nameMax: 60,
} as const

type ProfileIdentityData = NonNullable<ReturnType<typeof useProfileIdentity>["read"]["data"]>

const identityViewOf = (
    data: ProfileIdentityData,
    draft: string | undefined,
    email: string,
    nameMax: number,
    goalTitle: string | null,
) => {
    const name = draft ?? data.displayName ?? ""
    return {
        shownName: data.displayName ?? "",
        nameValue: name,
        email,
        avatarUrl: data.avatarUrl,
        avatarName: data.displayName ?? email,
        goalTitle,
        canSaveName: draft !== undefined && draft !== (data.displayName ?? ""),
        isNew: false,
        nameCount: `${name.length}/${nameMax}`,
    }
}

/** The editor of the profile: the avatar goes to the store on its own, the name waits for Save, which returns to the profile. */
export const useProfileEdit = (): ProfileEditState => {
    const t = useTranslations("app.profile")
    const locale = useLocale()
    const session = useSession()
    const origin = useOrigin()
    const identity = useProfileIdentity(locale)
    const cvLink = useQueryMyCvLinkSwr()
    const visibility = useMutateSetCvVisibilitySwr()
    const paths = useQueryOutcomePathsSwr(locale)
    const [goalDraft, setGoalDraft] = useState<string | null | undefined>(undefined)
    const [isRemoveOpen, setIsRemoveOpen] = useState(false)
    const activeGoal = paths.data?.activePathId ?? null
    const goalTitle = paths.data?.paths.find((path) => path.pathId === activeGoal)?.title ?? null
    const limits = identity.read.data?.limits ?? DEFAULT_LIMITS
    const email = session.session?.email ?? ""
    const identitySlot = mapSlot(slotOfSwr(identity.read), (data) =>
        identityViewOf(data, identity.draft, email, limits.nameMax, goalTitle),
    )
    const isIdentityFailed = "isError" in identitySlot
    const writes = useProfileEditWrites({
        identity,
        limits,
        goal: { draft: goalDraft, active: activeGoal, reload: () => paths.mutate() },
        closeRemove: () => setIsRemoveOpen(false),
    })
    return {
        pageTitle: t("edit.title"),
        labels: {
            ...labelsOf(
                t,
                identity.issue === "name" ? "" : profileIssueWordsOf(t, identity.issue, limits),
                limits.maxBytes,
            ),
            editMeta: identity.draft !== undefined || goalDraft !== undefined ? t("edit.unsaved") : undefined,
        },
        accept: limits.contentTypes.join(","),
        slotLabels: useSlotLabels()(t("cv.emptyWays"), { title: t("edit.errorTitle"), text: t("edit.errorText") }),
        identity: identitySlot,
        nameError: identity.issue === "name" ? profileIssueWordsOf(t, identity.issue, limits) : "",
        nameIdentity: isIdentityFailed ? { isForbidden: true } : identitySlot,
        cvLink: isIdentityFailed ? { isForbidden: true } : mapSlot(slotOfSwr(cvLink), (data) => cvLinkOf(origin, data)),
        goal: {
            label: t("edit.goal.label"),
            hint: t("edit.goal.goalHint"),
            placeholder: t("edit.goal.placeholder"),
            options: settledListSlot(
                mapSlot(slotOfSwr(paths), (data) => data.paths.map((path) => ({ id: path.pathId, label: path.title }))),
            ),
            value: goalDraft === undefined ? activeGoal : goalDraft,
        },
        state: {
            isSaving: identity.isSaving,
            isUploading: identity.isUploading,
            isRemoving: identity.isRemoving,
            canSave: "items" in identitySlot && !identity.isUploading,
            isRemoveOpen,
        },
        on: {
            changeName: identity.setDraft,
            changeGoal: setGoalDraft,
            save: writes.save,
            cancel: writes.back,
            uploadAvatar: identity.uploadAvatar,
            askRemove: () => setIsRemoveOpen(true),
            cancelRemove: () => setIsRemoveOpen(false),
            confirmRemove: writes.confirmRemove,
            setPublic: (isPublic) =>
                void visibility.trigger({ isPublic }).then((next) => cvLink.mutate(next, { revalidate: false })),
            retry: () => {
                void identity.read.mutate()
                void cvLink.mutate()
                void paths.mutate()
            },
        },
    }
}

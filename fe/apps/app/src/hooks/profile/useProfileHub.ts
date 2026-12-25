"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { useSession } from "@/hooks/auth"
import { useExperienceWords } from "@/hooks/experience"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import type { CopiedLine } from "@starci-next/ui"
import {
    useMutateSetCvVisibilitySwr,
    useMutateShowExperienceSwr,
    useQueryMyCvLinkSwr,
    useQueryMyExperienceSwr,
    useQueryMyProfileSwr,
    useQueryOutcomePathsSwr,
} from "@/hooks/swr"
import { consumeProfileSaved } from "@/modules/profile-notice"
import type { DataSlot, ProfileHubLabels, ProfileHubViews } from "@/modules/types"
import { cvLinkOf, cvOf, devicesOf, figuresOf, planOf } from "@/hooks/profileViews"
import { labelsOf } from "@/hooks/profileWords"
import { useOrigin } from "./useOrigin"
import { useProfileAccountReads } from "./useProfileAccountReads"
import { useGoodNewsToast, useRefusalToast } from "@/modules/toast"

type ProfileHubStateOn = {
    readonly setPublic: (isPublic: boolean) => void
    readonly toggleLine: (itemId: string) => void
    readonly copyLink: (itemId: string, url: string) => void
    readonly retry: () => void
}

/** What the profile page is drawn from and the commands it sends. */
export type ProfileHubState = {
    readonly pageTitle: string
    readonly labels: ProfileHubLabels
    readonly views: ProfileHubViews
    /** The line under the learner's name once the reads settle: the email, the kind of learner and the plan. */
    readonly metaLine: string | undefined
    readonly slotLabels: ReturnType<ReturnType<typeof useSlotLabels>>
    readonly isCvLinkBusy: boolean
    /** The line whose verification link was last copied, and whether the clipboard took it. */
    readonly copied: CopiedLine | undefined
    readonly on: ProfileHubStateOn
}

/** What one slot is read from: the answer of a read that may still be loading or failed. */
type SlotSource<T> = { readonly data: T | undefined; readonly error: unknown; readonly isLoading: boolean }

/** The slot of one read, worded by `map` once it settles. */
const slotOf = <T, U>(read: SlotSource<T>, map: (data: T) => U): DataSlot<U> => mapSlot(slotOfSwr(read), map)

/** A read that stays loading until the read it is shown with settles, so a page never words a half of the answer. */
const heldUntil = <T>(read: SlotSource<T>, isSettled: boolean): SlotSource<T> => ({
    data: isSettled ? read.data : undefined,
    error: read.error,
    isLoading: read.isLoading || (read.data !== undefined && !isSettled),
})

/** Tells once that the editor just saved: the mark is read from session storage and cleared. */
const useSavedNews = (title: string, description: string): void => {
    const tell = useGoodNewsToast()
    useEffect(() => {
        if (consumeProfileSaved()) tell({ title, description })
    }, [tell, title, description])
}

/** The read of the learner's experience, as the line switches need it. */
type ExperienceRead = Pick<ReturnType<typeof useQueryMyExperienceSwr>, "data" | "mutate">

/** The public switch of every CV line: it flips one line, and remembers per line whether that change is still saving; a change that was not saved is told by a toast. */
const useLineSwitches = (experience: ExperienceRead, failedWords: string) => {
    const show = useMutateShowExperienceSwr()
    const { refuse, closeLast } = useRefusalToast()
    const [states, setStates] = useState<Readonly<Record<string, "saving">>>({})
    const settle = (itemId: string, state: "idle" | "saving"): void =>
        setStates((current) => {
            const { [itemId]: _settled, ...rest } = current
            return state === "idle" ? rest : { ...rest, [itemId]: state }
        })
    const toggle = (itemId: string): void => {
        const item = experience.data?.items.find((each) => each.itemId === itemId)
        if (item === undefined || states[itemId] === "saving") return
        closeLast()
        settle(itemId, "saving")
        void show
            .trigger({ itemId, shownPublicly: !item.shownPublicly })
            .then(() => experience.mutate())
            .then(
                () => settle(itemId, "idle"),
                () => {
                    settle(itemId, "idle")
                    refuse({ title: failedWords })
                },
            )
    }
    return { states, toggle }
}

/** The goal of the learner, which learning owns and the profile does not: a failed read shows `failedLabel` instead of "no goal chosen". */
const useGoal = (locale: string, failedLabel: string) => {
    const paths = useQueryOutcomePathsSwr(locale)
    const activePath = paths.data?.paths.find((path) => path.pathId === paths.data?.activePathId)
    return {
        title: paths.data === undefined ? failedLabel : (activePath?.title ?? null),
        isSettled: paths.data !== undefined || paths.error !== undefined,
        mutate: paths.mutate,
    }
}

/** Copies the verification link of one line and remembers whether the clipboard took it. */
const useLineCopy = () => {
    const [copied, setCopied] = useState<CopiedLine>()
    const copyLink = (itemId: string, url: string): void =>
        void navigator.clipboard.writeText(url).then(
            () => setCopied({ itemId, isDone: true }),
            () => setCopied({ itemId, isDone: false }),
        )
    return { copied, copyLink }
}

/** The connected profile: identity, CV link, verified CV lines and the account panels, worded in the reader language. */
export const useProfileHub = (): ProfileHubState => {
    const t = useTranslations("app.profile")
    const format = useFormatter()
    const locale = useLocale()
    const words = useExperienceWords()
    const session = useSession()
    const isSignedIn = session.status === "signed-in"
    const origin = useOrigin()
    const profile = useQueryMyProfileSwr(locale)
    const slotLabels = useSlotLabels()(t("cv.empty"))
    const goal = useGoal(locale, slotLabels.error)
    const cvLink = useQueryMyCvLinkSwr()
    const visibility = useMutateSetCvVisibilitySwr()
    const experience = useQueryMyExperienceSwr(undefined)
    const lines = useLineSwitches(experience, t("cv.lineFailed"))
    useSavedNews(t("saved.title"), t("saved.text"))
    const { copied, copyLink } = useLineCopy()
    const { progress, devices, premium } = useProfileAccountReads(locale, isSignedIn)
    const limits = profile.data?.limits ?? { maxBytes: 2 * 1024 * 1024, nameMax: 60 }
    const hasVerified = experience.data?.items.some((item) => item.state === "verified")
    const isNew = profile.data?.displayName === null && profile.data?.avatarUrl === null
    // A failed experience read still settles the page: the learner is then not called new, and the ribbon drops the verified figure.
    const isExperienceSettled = experience.data !== undefined || experience.error !== undefined
    // The line under the name: the email, the kind of learner, then the plan once its read answered (never a guessed free plan).
    const metaLine =
        profile.data === undefined || !isExperienceSettled
            ? undefined
            : [
                  session.session?.email ?? "",
                  isNew && hasVerified === false ? t("meta.learnerNew") : t("meta.learner"),
                  ...(premium.data === undefined ? [] : [premium.data.isPremium ? t("meta.premium") : t("meta.free")]),
              ]
                  .filter((part) => part !== "")
                  .join(" · ")
    return {
        pageTitle: t("pageTitle"),
        labels: labelsOf(t, "", limits.maxBytes),
        slotLabels,
        metaLine,
        isCvLinkBusy: visibility.isMutating,
        copied,
        views: {
            identity: slotOf(heldUntil(profile, goal.isSettled), (data) => ({
                shownName: data.displayName ?? t("identity.unnamed"),
                nameValue: data.displayName ?? "",
                email: session.session?.email ?? "",
                avatarUrl: data.avatarUrl,
                avatarName: data.displayName ?? session.session?.email ?? "",
                goalTitle: goal.title,
                canSaveName: false,
                isNew: data.displayName === null && data.avatarUrl === null,
                nameCount: `${(data.displayName ?? "").length}/${limits.nameMax}`,
            })),
            cvLink: slotOf(cvLink, (data) => cvLinkOf(origin, data)),
            cv: slotOf(experience, (data) => cvOf({ t, words, locale, origin, lineStates: lines.states, data })),
            devices: settledListSlot(slotOf(devices, (list) => devicesOf(t, format, list))),
            plan: slotOf(premium, (data) => planOf(t, words, data)),
            // The ribbon waits for both reads it counts from, so the verified figure never shows a zero that has not been read.
            figures: slotOf(heldUntil(progress, isExperienceSettled), (data) => figuresOf(t, data, experience.data)),
        },
        on: {
            setPublic: (isPublic) => {
                void visibility.trigger({ isPublic }).then((next) => cvLink.mutate(next, { revalidate: false }))
            },
            toggleLine: lines.toggle,
            copyLink,
            retry: () => {
                void profile.mutate()
                void goal.mutate()
                void cvLink.mutate()
                void experience.mutate()
                void progress.mutate()
            },
        },
    }
}

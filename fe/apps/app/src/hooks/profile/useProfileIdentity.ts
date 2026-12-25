"use client"

import { useState } from "react"
import {
    usePutAvatarSwr,
    useMutateConfirmAvatarUploadSwr,
    useMutateRemoveAvatarSwr,
    useMutateRequestAvatarUploadSwr,
    useMutateSetProfileNameSwr,
    useQueryMyProfileSwr,
    type MyProfile,
} from "@/hooks/swr"
import type { ProfileIssue } from "@/hooks/profileWords"
import { avatarIssueOf, profileIssueOf, typeOfFile } from "./profile.shared"

/** What the identity part of the profile holds and does. */
export type ProfileIdentity = {
    /** The profile read; the name draft is not part of it. */
    readonly read: ReturnType<typeof useQueryMyProfileSwr>
    /** The name being typed, or undefined while the learner has not touched the field (the saved name shows). */
    readonly draft: string | undefined
    readonly setDraft: (value: string) => void
    /** Answers "none" once saved (or with nothing to save), else why the server refused. */
    readonly saveName: () => Promise<ProfileIssue>
    readonly isSaving: boolean
    readonly isSaved: boolean
    readonly uploadAvatar: (file: File) => void
    /** Rejects when the removal is refused; the caller tells why. */
    readonly removeAvatar: () => Promise<void>
    readonly isUploading: boolean
    readonly isRemoving: boolean
    readonly issue: ProfileIssue
}

/**
 * The name and the avatar of the signed-in learner. An avatar goes browser to object store on a signed address that fixes its type and
 * size: the file is checked against the limits first, the server signs, the browser sends the bytes, the server confirms what the
 * store holds. Each write answers the whole profile, which replaces the cached read without another round trip.
 */
export const useProfileIdentity = (locale: string): ProfileIdentity => {
    const read = useQueryMyProfileSwr(locale)
    const [draft, setDraft] = useState<string | undefined>(undefined)
    const [isSaved, setIsSaved] = useState(false)
    const [issue, setIssue] = useState<ProfileIssue>("none")
    const [isUploading, setIsUploading] = useState(false)
    const namer = useMutateSetProfileNameSwr()
    const requester = useMutateRequestAvatarUploadSwr()
    const confirmer = useMutateConfirmAvatarUploadSwr()
    const remover = useMutateRemoveAvatarSwr()
    const putter = usePutAvatarSwr()
    const keep = async (profile: MyProfile): Promise<void> => {
        await read.mutate(profile, { revalidate: false })
    }
    const saveName = async (): Promise<ProfileIssue> => {
        if (draft === undefined) return "none"
        setIssue("none")
        setIsSaved(false)
        try {
            await keep(await namer.trigger({ displayName: draft.trim() === "" ? null : draft, locale }))
            setDraft(undefined)
            setIsSaved(true)
            return "none"
        } catch (error) {
            // Only a refused name is about a field and stays on the page; any other refusal is the caller's to tell.
            const refused = profileIssueOf(error)
            if (refused === "name") setIssue(refused)
            return refused
        }
    }
    const sendAvatar = async (file: File): Promise<void> => {
        const contentType = typeOfFile(file)
        try {
            const upload = await requester.trigger({ contentType, size: file.size })
            if (await putter.trigger({ target: upload, file })) {
                await keep(await confirmer.trigger({ key: upload.key, contentType, size: file.size, locale }))
            } else {
                setIssue("failed")
            }
        } catch (error) {
            setIssue(profileIssueOf(error))
        }
    }
    const uploadAvatar = async (file: File): Promise<void> => {
        const limits = read.data?.limits
        if (limits === undefined) return
        const refused = avatarIssueOf(file, limits)
        setIssue(refused)
        if (refused !== "none") return
        setIsUploading(true)
        await sendAvatar(file)
        setIsUploading(false)
    }
    const removeAvatar = async (): Promise<void> => {
        setIssue("none")
        await keep(await remover.trigger({ locale }))
    }
    return {
        read,
        draft,
        setDraft: (value) => {
            setIsSaved(false)
            setIssue((before) => (before === "name" ? "none" : before))
            setDraft(value)
        },
        saveName,
        isSaving: namer.isMutating,
        isSaved,
        uploadAvatar: (file) => void uploadAvatar(file),
        removeAvatar,
        isUploading,
        isRemoving: remover.isMutating,
        issue,
    }
}

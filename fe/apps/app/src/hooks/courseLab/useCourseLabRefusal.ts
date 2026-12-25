"use client"

import { navigation } from "@starci-next/i18n/navigation"
import { noticeOfFailure } from "@/modules/course-lab"
import { useRefusalToast } from "@/modules/toast"

/** What the ways out of a refused command need: the words and the pairing code to issue. */
export type CourseLabRefusalInput = {
    readonly notices: Parameters<typeof noticeOfFailure>[1]
    readonly newCode: () => void
}

/** The refusals of the lab commands: `say` tells one, `closeLast` closes the last one as a new command is sent. */
type CourseLabRefusal = {
    readonly say: (failure: unknown, again: () => void) => void
    readonly closeLast: () => void
}

/** Says a command the relay refused by a toast, with its way out; `again` sends a plain command for the way that reconnects. */
export const useCourseLabRefusal = (input: CourseLabRefusalInput): CourseLabRefusal => {
    const router = navigation.useRouter()
    const { refuse, closeLast } = useRefusalToast()
    const say: CourseLabRefusal["say"] = (failure, again) => {
        const { title, description, action } = noticeOfFailure(failure, input.notices)
        const onAction = (): void => {
            if (action?.href !== undefined) router.push(action.href)
            else if (action?.id === "reconnect") again()
            else if (action?.id === "newCode") input.newCode()
        }
        refuse({
            title,
            description,
            ...(action === undefined ? {} : { action: { label: action.label, onAction } }),
        })
    }
    return { say, closeLast }
}

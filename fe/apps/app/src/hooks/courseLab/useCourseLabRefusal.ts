"use client"

import { navigation } from "@starci-next/i18n/navigation"
import { noticeOfFailure } from "@/modules/course-lab"
import { useRefusalToast } from "@/modules/toast"

/** What the ways out of a refused command need: the words and the pairing code to issue. */
export type CourseLabRefusalInput = {
    readonly notices: Parameters<typeof noticeOfFailure>[1]
    readonly newCode: () => void
}

/** Says a command the relay refused by a toast, with its way out; `again` sends a plain command for the way that reconnects. */
export const useCourseLabRefusal = (input: CourseLabRefusalInput): ((failure: unknown, again: () => void) => void) => {
    const router = navigation.useRouter()
    const toastRefusal = useRefusalToast()
    return (failure, again) => {
        const { title, description, action } = noticeOfFailure(failure, input.notices)
        const onAction = (): void => {
            if (action?.href !== undefined) router.push(action.href)
            else if (action?.id === "reconnect") again()
            else if (action?.id === "newCode") input.newCode()
        }
        toastRefusal({
            title,
            description,
            ...(action === undefined ? {} : { action: { label: action.label, onAction } }),
        })
    }
}

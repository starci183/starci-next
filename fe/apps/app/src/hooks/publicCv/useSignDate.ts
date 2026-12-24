"use client"

import { useFormatter } from "next-intl"

/** The day a line was signed, as the page writes dates. */
export const useSignDate = () => {
    const format = useFormatter()
    return (iso: string): string =>
        format.dateTime(new Date(iso), { day: "2-digit", month: "2-digit", year: "numeric" })
}

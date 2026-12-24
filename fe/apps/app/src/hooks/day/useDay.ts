"use client"

import { useFormatter } from "next-intl"

/** A day with its month and year in the reader's language ("12 thg 12, 2026"): the one way the app writes a date that stands alone. */
export const useDay = (): ((iso: string) => string) => {
    const format = useFormatter()
    return (iso) => format.dateTime(new Date(iso), { dateStyle: "medium" })
}

"use client"

import { useFormatter } from "next-intl"
import { unbroken } from "./day.shared"
import { useDay } from "./useDay"

/** A day with the hour after it in the reader's language ("20 thg 12, 2026, 09:00"): the one way the app writes when something happened. */
export const useMoment = (): ((iso: string) => string) => {
    const format = useFormatter()
    const day = useDay()
    return (iso) => `${day(iso)}, ${unbroken(format.dateTime(new Date(iso), { timeStyle: "short" }))}`
}

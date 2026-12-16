"use client"

import { useSyncExternalStore } from "react"

const PHONE_QUERY = "(max-width: 47.9375rem)"

const subscribePhone = (onChange: () => void): (() => void) => {
    const query = window.matchMedia(PHONE_QUERY)
    query.addEventListener("change", onChange)
    return () => query.removeEventListener("change", onChange)
}

const isPhoneNow = (): boolean => window.matchMedia(PHONE_QUERY).matches
const isPhoneOnServer = (): boolean => false

/** Whether the window is a phone width: the list shows fewer lines and the share sheet is a drawer. */
export const useIsPhone = (): boolean => useSyncExternalStore(subscribePhone, isPhoneNow, isPhoneOnServer)

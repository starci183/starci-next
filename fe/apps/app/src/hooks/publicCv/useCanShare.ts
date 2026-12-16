"use client"

import { useSyncExternalStore } from "react"
import { subscribeNothing } from "./publicCv.shared"

const canShareNow = (): boolean => typeof navigator.share === "function"
const canShareOnServer = (): boolean => false

/** Whether the browser offers the system share sheet. */
export const useCanShare = (): boolean => useSyncExternalStore(subscribeNothing, canShareNow, canShareOnServer)

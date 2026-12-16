"use client"

import { useSyncExternalStore } from "react"
import { subscribeNothing } from "./publicCv.shared"

const previewNow = (): string => document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? ""
const previewOnServer = (): string => ""

/** The preview image of this CV link, read from the page head. */
export const usePreviewSrc = (): string => useSyncExternalStore(subscribeNothing, previewNow, previewOnServer)

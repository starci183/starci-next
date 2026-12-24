"use client"

import { useEffect, useState } from "react"
import { RESEND_WAIT_SECONDS, type ResendCountdown } from "./auth.shared"

/** The seconds left before the sent email may be sent again; a new `sentKey` starts the wait over, undefined counts nothing. */
export const useResendCountdown = (sentKey: string | undefined): number => {
    const [countdown, setCountdown] = useState<ResendCountdown>({ key: sentKey, left: RESEND_WAIT_SECONDS })
    useEffect(() => {
        if (sentKey === undefined) return
        const timer = window.setInterval(() => {
            setCountdown((current) => {
                const base = current.key === sentKey ? current.left : RESEND_WAIT_SECONDS
                return { key: sentKey, left: Math.max(0, base - 1) }
            })
        }, 1000)
        return () => window.clearInterval(timer)
    }, [sentKey])
    return countdown.key === sentKey ? countdown.left : RESEND_WAIT_SECONDS
}

"use client"

import { useCallback, useEffect, useState } from "react"
import { useMutateIssueRelayPairCodeSwr, type IssuedRelayPairCode } from "@/hooks/swr"

/** Pairing command state and reissue action for an unpaired lab setup stage. */
export type CourseLabPairing = {
    readonly pairCommand: string
    readonly isIssuing: boolean
    readonly issue: () => void
}

/** Manages the relay pairing code shown when no machine is paired on the setup stage. */
export const useCourseLabPairing = (isUnpaired: boolean): CourseLabPairing => {
    const issuer = useMutateIssueRelayPairCodeSwr()
    const { trigger: triggerIssue, isMutating: isIssuing } = issuer
    const [code, setCode] = useState<IssuedRelayPairCode | undefined>(undefined)
    const [hasIssueFailed, setHasIssueFailed] = useState(false)

    const requestCode = useCallback((): void => {
        triggerIssue()
            .then(setCode)
            .catch(() => setHasIssueFailed(true))
    }, [triggerIssue])

    const issue = useCallback((): void => {
        setHasIssueFailed(false)
        requestCode()
    }, [requestCode])

    useEffect(() => {
        if (isUnpaired && code === undefined && !hasIssueFailed && !isIssuing) requestCode()
    }, [isUnpaired, code, hasIssueFailed, isIssuing, requestCode])

    useEffect(() => {
        if (code === undefined) return undefined
        const timer = setTimeout(() => setCode(undefined), Math.max(Date.parse(code.expiresAt) - Date.now(), 0))
        return () => clearTimeout(timer)
    }, [code])

    return {
        pairCommand: code === undefined ? "" : `starci-relay pair ${code.code}`,
        isIssuing,
        issue,
    }
}

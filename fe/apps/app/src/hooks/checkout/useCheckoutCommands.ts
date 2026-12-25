"use client"

import { useTranslations } from "next-intl"
import { useCallback } from "react"
import { useMutateStartPremiumCheckoutSwr } from "@/hooks/swr"
import { leaveForCheckout } from "@/modules/checkout"
import { useRefusalToast } from "@/modules/toast"
import { checkoutFailureOf, type CheckoutFailure } from "./checkout.shared"

/** What the checkout commands hand the screen. */
interface CheckoutCommands {
    /** True while a start is pending: the trigger is disabled so one press makes one order. */
    readonly isStarting: boolean
    /** Starts a checkout for the plan (and the rail, when chosen) and sends the browser to the gateway on success. */
    readonly start: (plan: string, rail: string | undefined) => void
}

/** The words of each reason a start fails, in the plans catalog. */
const FAILURE_WORDS = { session: "failureSession", refused: "failureRefused", other: "failureOther" } as const

/** The write of the plans screen: start a checkout, then leave for the gateway the server chose; a start that fails is told by a toast. */
export const useCheckoutCommands = (): CheckoutCommands => {
    const t = useTranslations("app.plans")
    const { refuse: tellRefusal, closeLast } = useRefusalToast()
    const mutation = useMutateStartPremiumCheckoutSwr()
    const { trigger } = mutation
    const start = useCallback(
        (plan: string, rail: string | undefined): void => {
            const refuse = (failure: CheckoutFailure): void => {
                tellRefusal({ title: t("failureTitle"), description: t(FAILURE_WORDS[failure]) })
            }
            closeLast()
            trigger({ plan, rail }).then(
                (checkout) => {
                    if (!leaveForCheckout(checkout.redirect)) refuse("other")
                },
                (error: unknown) => refuse(checkoutFailureOf(error)),
            )
        },
        [tellRefusal, closeLast, t, trigger],
    )
    return { isStarting: mutation.isMutating, start }
}

"use client"

import { useFormatter, useTranslations } from "next-intl"
import { useDay } from "@/hooks/day"
import { useState } from "react"
import { useSession } from "@/hooks/auth"
import { useCheckoutCommands } from "@/hooks/checkout"
import { loadingSlot, mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryMyPremiumSwr, useQueryPremiumPlansSwr } from "@/hooks/swr"
import { useSignInModalStore } from "@/hooks/zustand/signInModal"
import {
    PremiumPlansBase,
    type ComparisonRow,
    type FaqRow,
    type PlanOption,
    type PremiumPlansLabels,
    type PremiumPlansShape,
} from "./component"

/** The translator of this block's catalog namespace. */
type PlansTranslator = ReturnType<typeof useTranslations<"app.plans">>

/** The plan proposed first: the yearly offer when the server lists it, otherwise the first listed. */
const preferredPlan = (plans: ReadonlyArray<PlanOption>): string =>
    plans.find((plan) => plan.id === "yearly")?.id ?? plans[0]?.id ?? ""

/** The drawing the reader's session and entitlement select. */
const shapeOf = (isSignedOut: boolean, hasTerm: boolean): PremiumPlansShape => {
    if (isSignedOut) return "signedOut"
    return hasTerm ? "premium" : "ready"
}

/** The learning areas of the comparison: what each holds and what the free plan keeps. */
const comparisonOf = (t: PlansTranslator): ReadonlyArray<ComparisonRow> => [
    { id: "harness", title: t("area.harness.title"), text: t("area.harness.text"), free: "yes", premium: "yes" },
    {
        id: "essentialsFree",
        title: t("area.essentialsFree.title"),
        text: t("area.essentialsFree.text"),
        free: "yes",
        premium: "yes",
    },
    {
        id: "essentialsPremium",
        title: t("area.essentialsPremium.title"),
        text: t("area.essentialsPremium.text"),
        free: "locked",
        premium: "yes",
    },
    { id: "projects", title: t("area.projects.title"), text: t("area.projects.text"), free: "locked", premium: "yes" },
    { id: "practice", title: t("area.practice.title"), text: t("area.practice.text"), free: "yes", premium: "yes" },
    { id: "review", title: t("area.review.title"), text: t("area.review.text"), free: "yes", premium: "yes" },
    {
        id: "experience",
        title: t("area.experience.title"),
        text: t("area.experience.text"),
        free: "yes",
        premium: "yes",
    },
    {
        id: "experienceReview",
        title: t("area.experienceReview.title"),
        text: t("area.experienceReview.text"),
        free: "locked",
        premium: "yes",
    },
    {
        id: "devices",
        title: t("area.devices.title"),
        text: t("area.devices.text"),
        free: t("area.devices.free"),
        premium: t("area.devices.premium"),
    },
]

/** The quick questions and their answers. */
const faqOf = (t: PlansTranslator): ReadonlyArray<FaqRow> =>
    ["pay", "renew", "expire"].map((key) => ({
        id: key,
        question: t(`faq.${key}.question`),
        answer: t(`faq.${key}.answer`),
    }))

/** The words of the screen; `until` is the formatted end of an active term, when the reader has one. */
const labelsOf = (
    t: PlansTranslator,
    until: string | undefined,
    rail: string | undefined,
    isPlanKnown: boolean,
    retry: string,
): PremiumPlansLabels => ({
    title: t("title"),
    // An active term is told by the notice above the offers, so the header says only the free plan.
    meta: isPlanKnown && until === undefined ? t("metaFree") : undefined,
    currentPlanTitle: t("currentPlanTitle"),
    currentPlanFailed: t("currentPlanFailed"),
    retry,
    compareTitle: t("compareTitle"),
    compareLabel: t("compareLabel"),
    areaColumn: t("areaColumn"),
    freeColumn: t("freeColumn"),
    premiumColumn: t("premiumColumn"),
    yes: t("yes"),
    locked: t("locked"),
    faqTitle: t("faqTitle"),
    planLegend: t("planLegend"),
    summaryLabel: t("summaryLabel"),
    payWithLabel: t("payWithLabel"),
    payWithValue: t("payWithValue", { rail: rail === "payos" ? t("railPayos") : t("railSepay") }),
    renewLabel: t("renewLabel"),
    renewValue: t("renewValue"),
    totalLabel: t("totalLabel"),
    payNote: until === undefined ? t("payNote") : t("payNoteExtend", { date: until }),
    failureTitle: t("failureTitle"),
    startLabel: until === undefined ? t("startLabel") : t("extendLabel"),
    startingLabel: t("startingLabel"),
    startUnavailable: t("startUnavailable"),
    signInLabel: t("signInLabel"),
})

/** The Premium plans screen: reads the offers and the reader's entitlement, holds the plan choice, starts a checkout. */
export const PremiumPlans = () => {
    const t = useTranslations("app.plans")
    const format = useFormatter()
    const day = useDay()
    const slotLabels = useSlotLabels()
    const session = useSession()
    const isSignedIn = session.status === "signed-in"
    const read = useQueryPremiumPlansSwr()
    const mine = useQueryMyPremiumSwr(isSignedIn)
    const checkout = useCheckoutCommands()
    const setSignInOpen = useSignInModalStore((state) => state.setOpen)
    const [chosenPlan, setChosenPlan] = useState<string>()
    const entitlement = mine.data
    const premiumUntil = entitlement?.isPremium === true ? entitlement.premiumUntil : undefined
    const until = premiumUntil ? day(premiumUntil) : undefined
    const lastRail = entitlement?.lastRail ?? undefined
    const copies = new Map([
        ["monthly", { name: t("monthlyName"), note: t("monthlyNote"), tag: undefined }],
        ["yearly", { name: t("yearlyName"), note: t("yearlyNote"), tag: t("yearlyTag") }],
    ])
    const other = { name: t("otherName"), note: t("otherNote"), tag: undefined }
    const plans = mapSlot(slotOfSwr(read), (offers): ReadonlyArray<PlanOption> =>
        offers.map((offer) => ({
            id: offer.plan,
            ...(copies.get(offer.plan) ?? other),
            priceText: format.number(offer.amountVnd, { style: "currency", currency: offer.currency }),
        })),
    )
    const selectedPlan = chosenPlan ?? ("items" in plans ? preferredPlan(plans.items) : "")
    // Until the reader's own plan is known nothing is said about it: not "free", and the pay button waits.
    const isPlanPending =
        session.status === "unknown" || (isSignedIn && mine.data === undefined && mine.error === undefined)
    const isEntitlementFailed = isSignedIn && mine.data === undefined && mine.error !== undefined
    const slotWords = slotLabels(t("empty"))
    const failures = new Map([
        ["session", t("failureSession")],
        ["refused", t("failureRefused")],
        ["other", t("failureOther")],
    ])
    return (
        <PremiumPlansBase
            shape={shapeOf(session.status === "signed-out", until !== undefined)}
            props={{
                plans: isPlanPending && "items" in plans ? loadingSlot() : plans,
                slotLabels: { ...slotWords, error: t("unavailable") },
                isEntitlementFailed,
                comparison: comparisonOf(t),
                faq: faqOf(t),
                selectedPlan,
                isStarting: checkout.isStarting,
                isStartAvailable: isSignedIn && selectedPlan !== "",
                failureText: checkout.failure === undefined ? undefined : failures.get(checkout.failure),
                notice:
                    until === undefined
                        ? undefined
                        : {
                              title: t("premiumTitle", { date: until }),
                              description: t("premiumDescription", { date: until }),
                          },
                labels: labelsOf(
                    t,
                    until,
                    lastRail,
                    isSignedIn && !isPlanPending && !isEntitlementFailed,
                    slotWords.retry,
                ),
            }}
            on={{
                selectPlan: setChosenPlan,
                retry: () => void read.mutate(),
                retryEntitlement: () => void mine.mutate(),
                start: () => checkout.start(selectedPlan, lastRail),
                signIn: () => setSignInOpen(true),
            }}
        />
    )
}

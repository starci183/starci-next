"use client"

import { useFormatter, useTranslations } from "next-intl"
import { useDay } from "@/hooks/day"
import { useSession } from "@/hooks/auth"
import { isOrderNotFound } from "@/hooks/checkout"
import { loadingSlot, mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryMyPremiumSwr, useQueryPremiumOrderSwr } from "@/hooks/swr"
import { supportContact } from "@/modules/config"
import { APP_ROUTES } from "@/modules/routes"
import type { DataSlot } from "@/modules/types"
import {
    CheckoutResultBase,
    type CheckoutResultShape,
    type ResultAction,
    type ResultFact,
    type ResultView,
} from "./component"

/** Input of the result: the order the return address names. The address carries no verdict, so only the order id is read from it. */
type CheckoutResultProps = {
    readonly orderId: string | undefined
}

/** The drawing the server's order status selects; an unknown status keeps the verifying drawing and never claims success. */
const SHAPE_OF_STATUS = new Map<string, CheckoutResultShape>([
    ["active", "active"],
    ["failed", "failed"],
    ["expired", "expired"],
])

/** The translator of this block's catalog namespace. */
type ResultTranslator = ReturnType<typeof useTranslations<"app.checkoutResult">>

/** The words of each drawing: heading and body. */
const copiesOf = (t: ResultTranslator) => ({
    verifying: { title: t("verifyingTitle"), body: t("verifyingBody") },
    active: { title: t("activeTitle"), body: t("activeBody") },
    failed: { title: t("failedTitle"), body: t("failedBody") },
    expired: { title: t("expiredTitle"), body: t("expiredBody") },
    notFound: { title: t("notFoundTitle"), body: t("notFoundBody") },
    signedOut: { title: t("signedOutTitle"), body: t("signedOutBody") },
})

/** Combined shape and view stored inside the checkout result slot. */
interface ResultSlotItem {
    readonly shape: CheckoutResultShape
    readonly view: ResultView
}

/** The onward destinations of each drawing, one per state: a pending order only leads back to Learn, a paid one on to Projects, the rest to the plans. */
const actionsOf = (t: ResultTranslator) => {
    const plans: ResultAction = { label: t("plansLabel"), href: APP_ROUTES.premium }
    return {
        verifying: { commit: undefined, neutral: { label: t("homeLabel"), href: APP_ROUTES.home } },
        active: { commit: { label: t("projectsLabel"), href: APP_ROUTES.projects }, neutral: undefined },
        failed: { commit: { label: t("retryLabel"), href: APP_ROUTES.premium }, neutral: undefined },
        expired: { commit: { label: t("newOrderLabel"), href: APP_ROUTES.premium }, neutral: undefined },
        notFound: { commit: plans, neutral: undefined },
        signedOut: { commit: { label: t("signInLabel"), href: APP_ROUTES.signIn }, neutral: undefined },
    }
}

/** Builds a {@link ResultView} for the given shape, facts, and optional order code. */
const buildResultView = (
    t: ResultTranslator,
    shape: CheckoutResultShape,
    facts: ReadonlyArray<ResultFact>,
    code?: string,
): ResultView => {
    const copies = copiesOf(t)
    const actions = actionsOf(t)
    return {
        title: copies[shape].title,
        body: copies[shape].body,
        orderCrumb: code === undefined ? undefined : t("orderCrumb", { code }),
        facts,
        ...actions[shape],
    }
}

/** The states in which a reader who did pay may need a person to look the order up. */
const TRACED_SHAPES: ReadonlySet<CheckoutResultShape> = new Set(["failed", "expired"])

/** The body with where to send the order code, only on a closed order that has one and only when this deployment names a contact. */
const tracedBodyOf = (
    t: ResultTranslator,
    view: ResultView,
    shape: CheckoutResultShape,
    code: string | undefined,
): string => {
    const contact = supportContact()
    if (contact === undefined || code === undefined || !TRACED_SHAPES.has(shape)) return view.body
    return `${view.body} ${t("supportBody", { contact })}`
}

/** Maps a fetched premium order into a checkout result slot item. */
const mapOrderToSlotItem = (
    t: ResultTranslator,
    format: ReturnType<typeof useFormatter>,
    day: (iso: string) => string,
    found: NonNullable<ReturnType<typeof useQueryPremiumOrderSwr>["data"]>,
): ResultSlotItem => {
    const planNames = new Map([
        ["monthly", t("planMonthly")],
        ["yearly", t("planYearly")],
    ])
    const railNames = new Map([
        ["sepay", t("railSepay")],
        ["payos", t("railPayos")],
    ])
    const shape = SHAPE_OF_STATUS.get(found.status) ?? "verifying"
    const plan = planNames.get(found.plan) ?? t("planOther")
    const until = found.premiumUntil
    const code = found.rail === "sepay" ? found.orderCode : undefined
    const facts: ReadonlyArray<ResultFact> = [
        ...(code === undefined ? [] : [{ id: "code", term: t("factCode"), description: code }]),
        { id: "plan", term: t("factPlan"), description: plan },
        {
            id: "amount",
            term: t("factAmount"),
            description: format.number(found.amountVnd, { style: "currency", currency: "VND" }),
        },
        { id: "rail", term: t("factRail"), description: railNames.get(found.rail) ?? found.rail },
        ...(shape === "active" && until
            ? [
                  {
                      id: "until",
                      term: t("factUntil"),
                      description: day(until),
                  },
              ]
            : []),
    ]
    const view = buildResultView(t, shape, facts, code)
    return { shape, view: { ...view, body: tracedBodyOf(t, view, shape, code) } }
}

/**
 * The checkout result. It shows the state the server reports for the order, polling while the server says `verifying`; an address
 * with no order shows the reader's Premium term when one is active (the entitlement read), else that no order was found; a
 * `result` hint in the address is never read, so a cancelled order simply stays verifying until the server expires it.
 */
export const CheckoutResult = (props: CheckoutResultProps) => {
    const t = useTranslations("app.checkoutResult")
    const format = useFormatter()
    const day = useDay()
    const slotLabels = useSlotLabels()
    const session = useSession()
    const read = useQueryPremiumOrderSwr(props.orderId, session.status === "signed-in")
    const mine = useQueryMyPremiumSwr(session.status === "signed-in" && props.orderId === undefined)
    const settled: DataSlot<ResultSlotItem> = mapSlot(slotOfSwr(read), (found) =>
        mapOrderToSlotItem(t, format, day, found),
    )
    const fixed = (shape: CheckoutResultShape): DataSlot<ResultSlotItem> => ({
        items: { shape, view: buildResultView(t, shape, []) },
    })
    const premiumUntil = mine.data?.isPremium === true ? mine.data.premiumUntil : undefined
    const withoutOrder = (): DataSlot<ResultSlotItem> => {
        if (mine.data === undefined && mine.error === undefined) return loadingSlot()
        if (premiumUntil === undefined || premiumUntil === null) return fixed("notFound")
        const facts = [
            {
                id: "until",
                term: t("factUntil"),
                description: day(premiumUntil),
            },
        ]
        return { items: { shape: "active", view: buildResultView(t, "active", facts) } }
    }
    const picked = (): DataSlot<ResultSlotItem> => {
        if (session.status === "signed-out") return fixed("signedOut")
        if (session.status === "unknown") return loadingSlot()
        if (props.orderId === undefined) return withoutOrder()
        if (isOrderNotFound(read.error)) return fixed("notFound")
        return settled
    }
    const slot = picked()
    return (
        <CheckoutResultBase
            shape={"items" in slot ? slot.items.shape : "verifying"}
            props={{
                pageTitle: t("title"),
                factsLabel: t("factsLabel"),
                trailLabel: t("trailLabel"),
                plansLabel: t("premiumCrumb"),
                plansHref: APP_ROUTES.premium,
                view: mapSlot(slot, (item) => item.view),
                slotLabels: slotLabels(t("notFoundTitle"), {
                    title: t("unavailableTitle"),
                    text: t("unavailableBody"),
                }),
            }}
            on={{ retry: () => void read.mutate() }}
        />
    )
}

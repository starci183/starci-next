import type { DataTableRow } from "@starci/grammar/common"
import type { DataSlot, SlotLabels } from "@starci-next/ui"

/** The drawings of the plans screen: the settled reader, a reader who already holds Premium and one who is not signed in. */
export const PREMIUM_PLANS_SHAPES = ["ready", "premium", "signedOut"] as const

/** One drawing per member of {@link PREMIUM_PLANS_SHAPES}. */
export type PremiumPlansShape = (typeof PREMIUM_PLANS_SHAPES)[number]

/** One server-priced offer as the screen draws it: the price text is the server's amount, formatted. */
export interface PlanOption {
    readonly id: string
    readonly name: string
    readonly priceText: string
    readonly note: string
    readonly tag: string | undefined
}

/** One row of the free-versus-Premium comparison: a learning area, what it holds and what each plan gives. */
export interface ComparisonRow extends DataTableRow {
    readonly title: string
    readonly text: string
    readonly free: string
    /** What a locked area still keeps open, said in place of the plain "locked". */
    readonly freeText?: string
    readonly premium: string
}

/** One quick question and its answer. */
export interface FaqRow {
    readonly id: string
    readonly question: string
    readonly answer: string
}

/** The words the screen shows, resolved by the connected half. */
export interface PremiumPlansLabels {
    readonly title: string
    /** The plan the reader is on, or undefined while it is not known. */
    readonly meta: string | undefined
    readonly compareTitle: string
    readonly compareLabel: string
    readonly areaColumn: string
    readonly freeColumn: string
    readonly premiumColumn: string
    readonly yes: string
    readonly locked: string
    readonly faqTitle: string
    readonly planLegend: string
    readonly summaryLabel: string
    readonly payWithLabel: string
    readonly payWithValue: string
    readonly renewLabel: string
    readonly renewValue: string
    readonly totalLabel: string
    readonly payNote: string
    readonly failureTitle: string
    readonly startLabel: string
    readonly startingLabel: string
    readonly startUnavailable: string
    readonly signInLabel: string
    readonly currentPlanTitle: string
    readonly currentPlanFailed: string
    readonly retry: string
}

/** Notice shown to a reader who already holds Premium. */
export interface PremiumPlansNotice {
    readonly title: string
    readonly description: string
}

/** Resolved view data for {@link PremiumPlansBase}. */
export interface PremiumPlansData {
    readonly plans: DataSlot<ReadonlyArray<PlanOption>>
    readonly slotLabels: SlotLabels
    readonly comparison: ReadonlyArray<ComparisonRow>
    readonly faq: ReadonlyArray<FaqRow>
    readonly selectedPlan: string
    readonly isStarting: boolean
    readonly isStartAvailable: boolean
    readonly failureText: string | undefined
    readonly notice: PremiumPlansNotice | undefined
    /** Whether the read of the reader's own plan failed. */
    readonly isEntitlementFailed: boolean
    readonly labels: PremiumPlansLabels
}

/** Actions handled by {@link PremiumPlansBase}. */
export interface PremiumPlansHandlers {
    readonly selectPlan: (id: string) => void
    readonly retry: () => void
    readonly retryEntitlement: () => void
    readonly start: () => void
    readonly signIn: () => void
}

/** Everything the plans screen takes: atoms, one slot for the one read, and the actions that answer the reader's choices. */
export interface PremiumPlansBaseProps {
    readonly shape: PremiumPlansShape
    readonly props: PremiumPlansData
    readonly on: PremiumPlansHandlers
}

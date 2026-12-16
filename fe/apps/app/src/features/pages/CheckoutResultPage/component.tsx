import { CheckoutResult } from "@/components/blocks/CheckoutResult"

/** View state of the checkout result page. */
export type CheckoutResultPageBaseView = {
    readonly orderId: string | undefined
}

/** Props for {@link CheckoutResultPageBase}. */
export type CheckoutResultPageBaseProps = {
    /** The order the return address names. */
    readonly props: CheckoutResultPageBaseView
}

/** Draws the checkout result route: the result block, which owns its Page and header band. */
export const CheckoutResultPageBase = (props: CheckoutResultPageBaseProps) => (
    <CheckoutResult orderId={props.props.orderId} />
)

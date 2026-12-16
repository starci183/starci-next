import { ConfirmEmail } from "@/components/blocks/ConfirmEmail"

/** View state of the email confirmation page. */
export type SignInConfirmPageBaseView = {
    /** The token the emailed link carried, when it carried one. */
    readonly token: string | undefined
    readonly signInHref: string
}

/** Props for {@link SignInConfirmPageBase}. */
export type SignInConfirmPageBaseProps = {
    readonly props: SignInConfirmPageBaseView
}

/** The page the emailed confirmation link opens: the card that spends the token, inside the entry frame of the layout. */
export const SignInConfirmPageBase = (props: SignInConfirmPageBaseProps) => (
    <ConfirmEmail token={props.props.token} signInHref={props.props.signInHref} />
)

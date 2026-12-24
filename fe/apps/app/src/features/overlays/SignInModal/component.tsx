import { Dialog } from "@starci/grammar/common"
import { AuthPanel } from "@/components/blocks/AuthPanel"

/** View state of the sign-in modal. */
export type SignInModalBaseView = {
    readonly isOpen: boolean
    readonly title: string
    readonly closeLabel: string
    readonly returnTo: string
}

/** Handlers of the sign-in modal. */
export type SignInModalBaseOn = {
    readonly openChange: (isOpen: boolean) => void
    readonly headingChange: (title: string | undefined) => void
}

/** The modal's words, whether it is open, and the path the reader keeps (also where a social sign-in returns to). */
export type SignInModalBaseProps = {
    readonly props: SignInModalBaseView
    readonly on: SignInModalBaseOn
}

/** The sign-in flow (password, emailed code, social) in a grammar dialog above the page; a finished sign-in closes it in place. */
export const SignInModalBase = (props: SignInModalBaseProps) => (
    <Dialog
        isOpen={props.props.isOpen}
        onOpenChange={props.on.openChange}
        title={props.props.title}
        closeLabel={props.props.closeLabel}
        size="sm"
    >
        <AuthPanel
            mode="signIn"
            notice={undefined}
            destination={props.props.returnTo}
            returnTo={props.props.returnTo}
            presentation="modal"
            onHeadingChange={props.on.headingChange}
        />
    </Dialog>
)

import type { SyntheticEvent } from "react"
import { Button, Spinner, Stack } from "@starci/grammar/common"
import { AuthCardHeading, AuthNewLinkForm, type AuthNewLinkFormView } from "@starci-next/ui"

/** Resolved view data for {@link ConfirmEmailBase}. */
export interface ConfirmEmailData {
    readonly title: string
    readonly text: string
    readonly isWorking: boolean
    readonly signInLabel: string
    readonly signInHref: string
    /** Set for a link that is no good: the way to a new one. */
    readonly resend: AuthNewLinkFormView | undefined
}

/** Actions handled by {@link ConfirmEmailBase}. */
export interface ConfirmEmailHandlers {
    readonly resend: (input: FormData, event: SyntheticEvent<HTMLFormElement>) => void
}

/** Props for {@link ConfirmEmailBase}. */
export interface ConfirmEmailBaseProps {
    readonly props: ConfirmEmailData
    readonly on: ConfirmEmailHandlers
}

/**
 * What the emailed confirmation link came to, in words on the ground, and the way on: to sign in, or to a new link when this one is
 * no good. Waiting, done, a dead link and a failed call share one drawing, so the answer takes the place of the wait without the page moving.
 */
export const ConfirmEmailBase = (props: ConfirmEmailBaseProps) => {
    const { resend } = props.props
    return (
        <Stack gap="section">
            <AuthCardHeading title={props.props.title} subtitle={props.props.text} level={1} />
            {resend === undefined ? null : <AuthNewLinkForm form={resend} onSubmit={props.on.resend} />}
            {props.props.isWorking ? (
                <Spinner label={props.props.text} />
            ) : (
                <Button
                    variant={resend === undefined ? "primary" : "border"}
                    width="fill"
                    href={props.props.signInHref}
                    endArrow
                >
                    {props.props.signInLabel}
                </Button>
            )}
        </Stack>
    )
}

import { Button, Spinner, Stack } from "@starci/grammar/common"
import { AuthCardHeading } from "@starci-next/ui"

/** Resolved view data for {@link ConfirmEmailBase}. */
export interface ConfirmEmailData {
    readonly title: string
    readonly text: string
    readonly isWorking: boolean
    readonly signInLabel: string
    readonly signInHref: string
}

/** Props for {@link ConfirmEmailBase}. */
export interface ConfirmEmailBaseProps {
    readonly props: ConfirmEmailData
}

/**
 * What the emailed confirmation link came to, in words on the ground, and the way on to sign in. Waiting, done, a dead link and a
 * failed call share one drawing, so the answer takes the place of the wait without the page moving.
 */
export const ConfirmEmailBase = (props: ConfirmEmailBaseProps) => (
    <Stack gap="section">
        <AuthCardHeading title={props.props.title} subtitle={props.props.text} level={1} />
        {props.props.isWorking ? (
            <Spinner label={props.props.text} />
        ) : (
            <Button variant="primary" width="fill" href={props.props.signInHref}>
                {props.props.signInLabel}
            </Button>
        )}
    </Stack>
)

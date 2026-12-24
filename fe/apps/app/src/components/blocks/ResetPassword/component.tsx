import { useState, type SyntheticEvent } from "react"
import { Alert, Button, Form, Input, Spinner, Stack } from "@starci/grammar/common"
import { AuthCardHeading, AuthNewLinkForm, AuthPasswordLength, type AuthNewLinkFormView } from "@starci-next/ui"

/** The dead-link state, with the form that mails a new link, for {@link ResetPasswordBase}. */
export interface ResetPasswordInvalid {
    readonly title: string
    readonly text: string
    readonly form: AuthNewLinkFormView
    readonly signInLabel: string
    readonly signInHref: string
}

/** Password length bounds and label for {@link ResetPasswordBase}. */
export interface ResetPasswordLength {
    readonly label: string
    readonly min: number
    readonly max: number
}

/** Resolved view data for {@link ResetPasswordBase}. */
export interface ResetPasswordData {
    readonly title: string
    readonly subtitle: string
    readonly notice: string | undefined
    /** Set while the link is being checked: what the page is doing, in words. */
    readonly checking: string | undefined
    readonly invalid: ResetPasswordInvalid | undefined
    readonly newPasswordLabel: string
    readonly confirmLabel: string
    readonly passwordLength: ResetPasswordLength
    readonly passwordPlaceholder: string
    readonly confirmPlaceholder: string
    readonly reveal: string
    readonly hide: string
    readonly submitLabel: string
    readonly passwordError: string | undefined
    readonly confirmError: string | undefined
    readonly isPending: boolean
}

/** Actions handled by {@link ResetPasswordBase}. */
export interface ResetPasswordHandlers {
    readonly submit: (input: FormData, event: SyntheticEvent<HTMLFormElement>) => void
    readonly requestLink: (input: FormData, event: SyntheticEvent<HTMLFormElement>) => void
    readonly passwordReading: (count: number) => string
}

/** Props for {@link ResetPasswordBase}. */
export interface ResetPasswordBaseProps {
    readonly props: ResetPasswordData
    readonly on: ResetPasswordHandlers
}

/**
 * The new-password form of the emailed reset link, with the length gauge under the first field. The block marks what is wrong: `aria`
 * keeps the browser from holding back a submit over a field the last one marked.
 */
const NewPasswordForm = (props: ResetPasswordBaseProps) => {
    const [count, setCount] = useState(0)
    const length = props.props.passwordLength
    return (
        <Form
            label={props.props.title}
            validationBehavior="aria"
            isPending={props.props.isPending}
            onSubmit={props.on.submit}
        >
            <Stack gap="row">
                {props.props.notice === undefined ? null : <Alert tone="negative" title={props.props.notice} />}
                <Stack gap="identity">
                    <Input
                        id="auth-new-password"
                        name="password"
                        label={props.props.newPasswordLabel}
                        placeholder={props.props.passwordPlaceholder}
                        kind="newPassword"
                        onValueChange={(value) => setCount(value.length)}
                        revealLabel={props.props.reveal}
                        hideLabel={props.props.hide}
                        isRequired
                        isInvalid={props.props.passwordError !== undefined}
                        errorMessage={props.props.passwordError}
                    />
                    <AuthPasswordLength
                        label={length.label}
                        count={count}
                        min={length.min}
                        max={length.max}
                        reading={props.on.passwordReading(count)}
                    />
                </Stack>
                <Input
                    id="auth-new-confirm"
                    name="confirm"
                    label={props.props.confirmLabel}
                    placeholder={props.props.confirmPlaceholder}
                    kind="newPassword"
                    revealLabel={props.props.reveal}
                    hideLabel={props.props.hide}
                    isRequired
                    isInvalid={props.props.confirmError !== undefined}
                    errorMessage={props.props.confirmError}
                />
                <Button type="submit" variant="primary" width="fill" isPending={props.props.isPending}>
                    {props.props.submitLabel}
                </Button>
            </Stack>
        </Form>
    )
}

/** What the emailed reset link opens, on the ground: a short wait while the link is checked, then the new-password form, or the dead-link words with the way to a new link. */
export const ResetPasswordBase = (props: ResetPasswordBaseProps) => {
    const { invalid, checking, title, subtitle } = props.props
    if (invalid !== undefined)
        return (
            <Stack gap="section">
                <AuthCardHeading title={invalid.title} subtitle={invalid.text} level={1} />
                <AuthNewLinkForm form={invalid.form} onSubmit={props.on.requestLink} />
                <Button variant="border" width="fill" href={invalid.signInHref}>
                    {invalid.signInLabel}
                </Button>
            </Stack>
        )
    return (
        <Stack gap="section">
            <AuthCardHeading title={title} subtitle={checking ?? subtitle} level={1} />
            {checking === undefined ? <NewPasswordForm {...props} /> : <Spinner label={checking} />}
        </Stack>
    )
}

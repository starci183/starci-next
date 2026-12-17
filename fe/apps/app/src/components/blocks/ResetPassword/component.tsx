import { useState } from "react"
import { Alert, Button, Form, Input, Stack, SurfaceCard } from "@starci/grammar/common"
import { ArtImage, AuthCardHeading, AuthLinkNotice, AuthPasswordLength, areaArt } from "@starci-next/ui"

/** Facts shown when the password-reset link is expired or already spent. */
export interface ResetPasswordExpiredFacts {
    readonly once: string
    readonly expires: string
    readonly again: string
}

/** Expired-link notice state for {@link ResetPasswordBase}. */
export interface ResetPasswordInvalid {
    readonly title: string
    readonly text: string
    readonly facts: ResetPasswordExpiredFacts
    readonly againLabel: string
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
    readonly staticsBase: string
    readonly notice: string | undefined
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
    readonly submit: (input: FormData) => void
    readonly passwordReading: (count: number) => string
}

/** Props for {@link ResetPasswordBase}. */
export interface ResetPasswordBaseProps {
    readonly props: ResetPasswordData
    readonly on: ResetPasswordHandlers
}

/** The new-password form of the emailed reset link, with the length gauge under the first field. */
const NewPasswordForm = (props: ResetPasswordBaseProps) => {
    const [count, setCount] = useState(0)
    const length = props.props.passwordLength
    return (
        <Form label={props.props.title} isPending={props.props.isPending} onSubmit={props.on.submit}>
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

/** The card the emailed reset link opens: the new-password form, or the expired-link card when the link is no longer usable. */
export const ResetPasswordBase = (props: ResetPasswordBaseProps) => {
    const art = <ArtImage asset={areaArt("auth")} base={props.props.staticsBase} />
    return (
        <SurfaceCard ariaLabel={props.props.invalid?.title ?? props.props.title} measure="formCompact">
            {props.props.invalid !== undefined ? (
                <AuthLinkNotice
                    art={art}
                    title={props.props.invalid.title}
                    text={props.props.invalid.text}
                    facts={props.props.invalid.facts}
                    actionLabel={props.props.invalid.againLabel}
                    actionHref={props.props.invalid.signInHref}
                />
            ) : (
                <Stack gap="section">
                    {art}
                    <AuthCardHeading title={props.props.title} subtitle={props.props.subtitle} level={1} />
                    <NewPasswordForm {...props} />
                </Stack>
            )}
        </SurfaceCard>
    )
}

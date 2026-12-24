import { AuthPasswordLength } from "../AuthPasswordLength"
import type { AuthDetailsLabels, AuthDetailsShape } from "./types"
import { Button, Checkbox, Cluster, Form, Input, Stack, Text, TextAction, type FormProps } from "@starci/grammar/common"

export type { AuthDetailsLabels } from "./types"

/** The details form as the connected block resolves it; each `*Error` is the resolved message under that field, or undefined. */
type AuthDetailsFormProps = {
    readonly shape: AuthDetailsShape
    readonly labels: AuthDetailsLabels
    readonly isPending: boolean
    readonly isTermsAccepted: boolean
    /** The credentials were refused: the password field is marked without a second message (the alert says it). */
    readonly isRefused: boolean
    readonly emailError: string | undefined
    readonly passwordError: string | undefined
    readonly confirmError: string | undefined
    readonly termsError: string | undefined
    readonly onSubmit: NonNullable<FormProps["onSubmit"]>
    /** How many characters of the new password the reader has typed, for the length gauge. */
    readonly passwordCount: number
    readonly onPasswordChange: (count: number) => void
    readonly onTermsChange: (isAccepted: boolean) => void
    readonly onForgot: () => void
}

/** What the sign-up extras need: the confirmation field and the terms checkbox. */
type SignUpExtrasProps = {
    readonly labels: AuthDetailsLabels
    readonly isTermsAccepted: boolean
    readonly confirmError: string | undefined
    readonly termsError: string | undefined
    readonly onTermsChange: (isAccepted: boolean) => void
}

/** The confirmation of a new password and the terms the learner accepts. */
const SignUpExtras = (props: SignUpExtrasProps) => (
    <>
        <Input
            id="auth-confirm"
            name="confirm"
            label={props.labels.confirm}
            placeholder={props.labels.confirmPlaceholder}
            kind="newPassword"
            revealLabel={props.labels.reveal}
            hideLabel={props.labels.hide}
            isRequired
            isInvalid={props.confirmError !== undefined}
            errorMessage={props.confirmError}
        />
        <Checkbox
            name="acceptTerms"
            label={props.labels.terms}
            isSelected={props.isTermsAccepted}
            isInvalid={props.termsError !== undefined}
            errorMessage={props.termsError}
            onSelectedChange={props.onTermsChange}
        />
    </>
)

/** What the password field needs. */
type PasswordFieldProps = {
    readonly labels: AuthDetailsLabels
    readonly isSignUp: boolean
    readonly isInvalid: boolean
    readonly error: string | undefined
    readonly count: number
    readonly onCountChange: (count: number) => void
    /** Sign-in only: the "forgot password" action drawn beside the label of the field. */
    readonly onForgot: (() => void) | undefined
}

type PasswordLabelRowProps = { readonly labels: AuthDetailsLabels; readonly onForgot: () => void }

/** The label row of the sign-in password field: the label and, beside it, the way to a reset. */
const PasswordLabelRow = (props: PasswordLabelRowProps) => (
    <Cluster gap="inline" justify="between">
        {/* The field label's weight (medium), since the Input's own label is hidden for this row. */}
        <Text role="label.item">{props.labels.password}</Text>
        <TextAction appearance="inline" onPress={props.onForgot}>
            {props.labels.forgotLink}
        </TextAction>
    </Cluster>
)

/** The password field: a new password with its rule hint on sign-up, the current one otherwise. */
const PasswordField = (props: PasswordFieldProps) => {
    const length = props.labels.passwordLength
    return (
        <Stack gap="identity">
            {props.onForgot === undefined ? null : <PasswordLabelRow labels={props.labels} onForgot={props.onForgot} />}
            <Input
                id="auth-password"
                name="password"
                label={props.labels.password}
                isLabelHidden={props.onForgot !== undefined}
                placeholder={props.labels.passwordPlaceholder}
                kind={props.isSignUp ? "newPassword" : "password"}
                onValueChange={(value) => props.onCountChange(value.length)}
                revealLabel={props.labels.reveal}
                hideLabel={props.labels.hide}
                isRequired
                isInvalid={props.isInvalid}
                errorMessage={props.error}
            />
            {props.isSignUp ? (
                <AuthPasswordLength
                    label={length.label}
                    count={props.count}
                    min={length.min}
                    max={length.max}
                    reading={length.reading(props.count)}
                />
            ) : null}
        </Stack>
    )
}

/** What the credential fields need: the whole form but its submit and pending flag. */
type FieldsProps = Omit<AuthDetailsFormProps, "onSubmit" | "isPending">

/** The credential fields of the shape: email and password, email and password pair with terms, or the email alone. */
const Fields = (props: FieldsProps) => {
    const isSignUp = props.shape === "signUp"
    return (
        <>
            <Input
                id="auth-email"
                name="email"
                label={props.labels.email}
                placeholder={props.labels.emailPlaceholder}
                kind="email"
                // Sign-in draws its password label itself (the reset link beside it), so neither field marks required there; the submit checks the address.
                isRequired={props.shape !== "signIn"}
                isInvalid={props.emailError !== undefined}
                errorMessage={props.emailError}
            />
            {props.shape === "forgot" ? null : (
                <PasswordField
                    labels={props.labels}
                    isSignUp={isSignUp}
                    isInvalid={props.passwordError !== undefined || props.isRefused}
                    error={props.passwordError}
                    count={props.passwordCount}
                    onCountChange={props.onPasswordChange}
                    onForgot={props.shape === "signIn" ? props.onForgot : undefined}
                />
            )}
            {isSignUp ? (
                <SignUpExtras
                    labels={props.labels}
                    isTermsAccepted={props.isTermsAccepted}
                    confirmError={props.confirmError}
                    termsError={props.termsError}
                    onTermsChange={props.onTermsChange}
                />
            ) : null}
        </>
    )
}

/**
 * The details form of the sign-in screen: the fields of its shape and the one primary submit. The submit is always pressable and the block
 * marks what is missing: `aria` keeps the browser from holding back a submit over a field the last one marked.
 */
export const AuthDetailsForm = (props: AuthDetailsFormProps) => (
    <Form label={props.labels.form} validationBehavior="aria" isPending={props.isPending} onSubmit={props.onSubmit}>
        <Stack gap="row">
            <Fields {...props} />
            <Button type="submit" variant="primary" width="fill" isPending={props.isPending}>
                {props.labels.submit}
            </Button>
        </Stack>
    </Form>
)

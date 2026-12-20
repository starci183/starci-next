/** The shape of the details form: sign in, sign up or the forgot-password email alone. */
export type AuthDetailsShape = "signIn" | "signUp" | "forgot"
type AuthDetailsLabelsPasswordLength = {
    readonly label: string
    readonly min: number
    readonly max: number
    readonly reading: (count: number) => string
}

/** The words of the details form, resolved by the connected block. */
export interface AuthDetailsLabels {
    readonly form: string
    readonly email: string
    readonly password: string
    readonly newPassword: string
    readonly confirm: string
    /** The length rule of a new password: its words, bounds and the reading beside the gauge. */
    readonly passwordLength: AuthDetailsLabelsPasswordLength
    readonly emailPlaceholder: string
    readonly passwordPlaceholder: string
    readonly confirmPlaceholder: string
    readonly reveal: string
    readonly hide: string
    readonly terms: string
    readonly forgotLink: string
    /** Why the sign-up submit waits: the terms are not accepted yet. */
    readonly termsRequired: string
    readonly submit: string
}

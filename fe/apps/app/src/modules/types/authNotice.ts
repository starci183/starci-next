/** The message under each field of the forms, or undefined for a field with no refusal. */
export type FieldErrors = {
    readonly emailError: string | undefined
    readonly passwordError: string | undefined
    readonly confirmError: string | undefined
    readonly termsError: string | undefined
}

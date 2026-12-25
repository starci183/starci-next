import { Button, Form, Input, type FormProps } from "@starci/grammar/common"

/** The form that mails a new link, in words. */
export type AuthNewLinkFormView = {
    readonly emailLabel: string
    readonly emailPlaceholder: string
    readonly emailError: string | undefined
    readonly submitLabel: string
    readonly isPending: boolean
}

/** Props for {@link AuthNewLinkForm}. */
type AuthNewLinkFormProps = {
    readonly form: AuthNewLinkFormView
    readonly onSubmit: NonNullable<FormProps["onSubmit"]>
}

/**
 * The way on from a dead emailed link: the address field and the button that mails a new one, with what the last request came to above.
 * The block marks a wrong address: `aria` keeps the browser from holding back a submit over a field the last one marked.
 */
export const AuthNewLinkForm = (props: AuthNewLinkFormProps) => {
    const { form } = props
    return (
        <Form label={form.submitLabel} validationBehavior="aria" isPending={form.isPending} onSubmit={props.onSubmit}>
            <Input
                id="auth-new-link-email"
                name="email"
                label={form.emailLabel}
                placeholder={form.emailPlaceholder}
                kind="email"
                isRequired
                isInvalid={form.emailError !== undefined}
                errorMessage={form.emailError}
            />
            <Button type="submit" variant="primary" width="fill" isPending={form.isPending}>
                {form.submitLabel}
            </Button>
        </Form>
    )
}

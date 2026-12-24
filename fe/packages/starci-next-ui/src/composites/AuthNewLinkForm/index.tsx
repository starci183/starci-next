import { Alert, Button, Form, Input, Stack, type FormProps } from "@starci/grammar/common"

/** What a request for a new link came to: sent, or why it did not go. */
export type AuthNewLinkNotice = {
    readonly tone: "affirmative" | "negative"
    readonly title: string
    readonly text?: string
}

/** The form that mails a new link, in words. */
export type AuthNewLinkFormView = {
    readonly emailLabel: string
    readonly emailPlaceholder: string
    readonly emailError: string | undefined
    readonly submitLabel: string
    readonly isPending: boolean
    readonly notice: AuthNewLinkNotice | undefined
}

/** Props for {@link AuthNewLinkForm}. */
type AuthNewLinkFormProps = {
    readonly form: AuthNewLinkFormView
    readonly onSubmit: NonNullable<FormProps["onSubmit"]>
}

/** Props for the notice over the field. */
type NewLinkNoticeProps = { readonly notice: AuthNewLinkNotice | undefined }

/** What the last request came to, over the field; nothing before one was sent. */
const NewLinkNotice = (props: NewLinkNoticeProps) => {
    if (props.notice === undefined) return null
    const { tone, title, text } = props.notice
    return <Alert tone={tone} title={title} {...(text === undefined ? {} : { description: text })} />
}

/**
 * The way on from a dead emailed link: the address field and the button that mails a new one, with what the last request came to above.
 * The block marks a wrong address: `aria` keeps the browser from holding back a submit over a field the last one marked.
 */
export const AuthNewLinkForm = (props: AuthNewLinkFormProps) => {
    const { form } = props
    return (
        <Form label={form.submitLabel} validationBehavior="aria" isPending={form.isPending} onSubmit={props.onSubmit}>
            <Stack gap="row">
                <NewLinkNotice notice={form.notice} />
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
            </Stack>
        </Form>
    )
}

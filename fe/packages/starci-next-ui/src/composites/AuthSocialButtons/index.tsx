import { Button, Divider, Stack } from "@starci/grammar/common"

/** One social sign-in button: the provider id handed back on press and its "Continue with …" label. */
type AuthSocialProvider = {
    readonly id: string
    readonly label: string
}

/**
 * The social sign-in buttons as the connected block resolves them: one per provider the deployment offers (Google, then GitHub),
 * `pendingId` naming the provider the browser is leaving for while it leaves.
 */
type AuthSocialButtonsProps = {
    readonly providers: ReadonlyArray<AuthSocialProvider>
    readonly dividerLabel: string
    /** The provider the browser is leaving for, or undefined; every button is disabled while one is pending. */
    readonly pendingId: string | undefined
    /** The label the pending button shows in place of its own (it names the provider). */
    readonly pendingLabel: string
    readonly isDisabled: boolean
    readonly onChoose: (id: string) => void
}

/** The provider buttons, each the same border button, then the "or" divider that leads to the credential form. */
export const AuthSocialButtons = (props: AuthSocialButtonsProps) => (
    <Stack gap="row">
        {props.providers.map((provider) => {
            const isPending = props.pendingId === provider.id
            return (
                <Button
                    key={provider.id}
                    variant="border"
                    width="fill"
                    isPending={isPending}
                    isDisabled={props.isDisabled || props.pendingId !== undefined}
                    onPress={() => props.onChoose(provider.id)}
                >
                    {isPending ? props.pendingLabel : provider.label}
                </Button>
            )
        })}
        <Divider label={props.dividerLabel} />
    </Stack>
)

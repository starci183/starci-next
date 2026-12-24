import { Alert, CopyField, Stack } from "@starci/grammar/common"

/** What a secret answered once needs: what to do with it now, its name, the clear value the copy writes, and the copy words. */
type SecretCopyProps = {
    readonly title: string
    readonly text: string
    readonly label: string
    /** The clear secret: only the copy reads it; the field draws bullets and its last four characters. */
    readonly secret: string
    readonly copyLabel: string
    readonly copiedLabel: string
    readonly copyErrorLabel: string
}

/** A secret the server answers once, to be copied into another tool: the notice to copy it now, then the secret masked, its last four characters visible, copied in full. */
export const SecretCopy = (props: SecretCopyProps) => (
    <Stack gap="section">
        <Alert tone="informative" title={props.title} description={props.text} />
        <CopyField
            label={props.label}
            masked
            lastFour={props.secret.slice(-4)}
            onCopy={() => props.secret}
            copyLabel={props.copyLabel}
            copiedLabel={props.copiedLabel}
            copyErrorLabel={props.copyErrorLabel}
        />
    </Stack>
)

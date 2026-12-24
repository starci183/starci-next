import { CopyField } from "@starci/grammar/common"

/** What a secret shown once needs: its name, the clear value the copy writes, and the copy words. */
type SecretCopyProps = {
    readonly label: string
    /** The clear secret: only the copy reads it; the field draws bullets and its last four characters. */
    readonly secret: string
    readonly copyLabel: string
    readonly copiedLabel: string
    readonly copyErrorLabel: string
}

/** A secret shown once, to be copied into another tool: masked, its last four characters visible, copied in full. */
export const SecretCopy = (props: SecretCopyProps) => (
    <CopyField
        label={props.label}
        masked
        lastFour={props.secret.slice(-4)}
        onCopy={() => props.secret}
        copyLabel={props.copyLabel}
        copiedLabel={props.copiedLabel}
        copyErrorLabel={props.copyErrorLabel}
    />
)

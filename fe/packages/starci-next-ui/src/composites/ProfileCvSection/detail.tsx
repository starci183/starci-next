import { Alert, Stack, Text } from "@starci/grammar/common"
import type { ProfileCvLine } from "./types"

/** Props for {@link CvLineDetail}. */
type CvLineDetailProps = {
    readonly line: ProfileCvLine
    readonly failedLabel: string
}

/** Under one CV line: who signed it and on what, on a line of its own so it wraps, and the notice of a change that was not saved. */
export const CvLineDetail = (props: CvLineDetailProps) => (
    <Stack gap="inline">
        <Text role="caption" tone="muted">
            {[props.line.signed, props.line.evidence].filter(Boolean).join(" · ")}
        </Text>
        {props.line.lineState === "failed" ? <Alert tone="negative" title={props.failedLabel} /> : null}
    </Stack>
)

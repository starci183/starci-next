import { Alert, Stack, Switch, Text } from "@starci/grammar/common"
import type { ProfileCvLine, ProfileHubLabels } from "./types"

/** Props for {@link CvLineDetail}. */
type CvLineDetailProps = {
    readonly line: ProfileCvLine
    readonly labels: ProfileHubLabels
    readonly onToggle: () => void
}

/** What the public switch of a line says under its name: the save under way, else what the public CV shows. */
const switchHintOf = (line: ProfileCvLine, labels: ProfileHubLabels): string => {
    if (line.lineState === "saving") return labels.lineSaving
    return line.isPublic ? labels.lineShownHint : labels.lineHidden
}

/** Under one CV line: who signed it and on what, on a line of its own so it wraps, the named public switch, and the notice of a change that was not saved. */
export const CvLineDetail = (props: CvLineDetailProps) => (
    <Stack gap="inline">
        <Text role="caption" tone="muted">
            {[props.line.signed, props.line.evidence].filter(Boolean).join(" · ")}
        </Text>
        <Switch
            kind="compact"
            label={props.labels.lineShown}
            description={switchHintOf(props.line, props.labels)}
            isSelected={props.line.isPublic}
            isDisabled={props.line.lineState === "saving"}
            onSelectedChange={props.onToggle}
        />
        {props.line.lineState === "failed" ? <Alert tone="negative" title={props.labels.lineFailed} /> : null}
    </Stack>
)

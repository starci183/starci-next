import { Alert, Stack, Switch } from "@starci/grammar/common"
import type { ProfileCvLine, ProfileHubLabels } from "./types"

/** Props for {@link CvLineDetail}. */
type CvLineDetailProps = {
    readonly line: ProfileCvLine
    readonly labels: ProfileHubLabels
    readonly onToggle: () => void
}

/** Under one CV line: the named public switch, with the save under way or what turning it off does, and the notice of a change that was not saved. */
export const CvLineDetail = (props: CvLineDetailProps) => (
    <Stack gap="inline">
        <Switch
            kind="compact"
            label={props.labels.lineShown}
            description={props.line.lineState === "saving" ? props.labels.lineSaving : props.labels.lineShownHint}
            isSelected={props.line.isPublic}
            isDisabled={props.line.lineState === "saving"}
            onSelectedChange={props.onToggle}
        />
        {props.line.lineState === "failed" ? <Alert tone="negative" title={props.labels.lineFailed} /> : null}
    </Stack>
)

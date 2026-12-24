import { Badge, Text, type InlineStatusState } from "@starci/grammar/common"

/** The words of a status and its run state; without a state (not started, not run) the words are no chip. */
type StateMarkProps = { readonly label: string; readonly state: InlineStatusState | undefined }

/** A status said once: a chip with the state's glyph and colour, or muted words when there is no state yet. */
export const StateMark = (props: StateMarkProps) =>
    props.state === undefined ? <Text tone="muted">{props.label}</Text> : <Badge state={props.state}>{props.label}</Badge>

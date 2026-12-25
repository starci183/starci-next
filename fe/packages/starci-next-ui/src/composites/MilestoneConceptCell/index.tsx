import { Badge, Stack, Text } from "@starci/grammar/common"

/** One evidence slot in words. */
type EvidenceLine = { readonly id: string; readonly text: string }

/** The chip of a concept that has a state. */
type ConceptBadge = { readonly label: string; readonly state: "done" | "inProgress" | "error" | "waiting" }

/** One concept of a milestone as the columns of its table read it, already in words. */
type MilestoneConceptCellData = {
    readonly label: string
    readonly kindLabel: string
    readonly lesson: string
    readonly evidence: ReadonlyArray<EvidenceLine>
    readonly stateLabel: string
    /** The chip of a concept that has a state; none while nothing ran. */
    readonly badge: ConceptBadge | undefined
    readonly soonNote: string
}

/** Props for {@link MilestoneConceptCell}. */
type MilestoneConceptCellProps = {
    readonly concept: MilestoneConceptCellData
    readonly columnId: string
}

/** One cell: the concept with its kind, its lesson, the state of each evidence slot, or where it stands. */
export const MilestoneConceptCell = (props: MilestoneConceptCellProps) => {
    const { concept, columnId } = props
    if (columnId === "lesson")
        return (
            <Text tone="muted" overflow="wrap">
                {concept.lesson}
            </Text>
        )
    if (columnId === "evidence")
        return (
            <Stack gap="identity">
                {concept.evidence.map((line) => (
                    <Text key={line.id} tone="muted" overflow="wrap">
                        {line.text}
                    </Text>
                ))}
            </Stack>
        )
    if (columnId === "state")
        return (
            <Stack gap="identity">
                {concept.badge === undefined ? (
                    <Text tone="muted">{concept.stateLabel}</Text>
                ) : (
                    <Badge state={concept.badge.state}>{concept.badge.label}</Badge>
                )}
                {concept.soonNote === "" ? null : <Text tone="muted">{concept.soonNote}</Text>}
            </Stack>
        )
    return (
        <Stack gap="identity">
            <Text role="label.item" overflow="wrap">
                {concept.label}
            </Text>
            <Text tone="muted" overflow="wrap">
                {concept.kindLabel}
            </Text>
        </Stack>
    )
}

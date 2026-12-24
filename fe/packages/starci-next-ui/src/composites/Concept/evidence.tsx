import { Stack, Text, type DescriptionListItem, type ListRowData } from "@starci/grammar/common"
import type { EvidenceChipView } from "../ConceptDrawer/types"
import { StateMark } from "../StateMark"

/** One evidence of a concept: its chip, its note as a sentence, and the command its row carries (empty when it has none). */
export type ConceptEvidence = {
    readonly chip: EvidenceChipView
    readonly note: string
    readonly command: Partial<ListRowData>
}

/** One evidence: its note as a sentence, and its command unless the banner above already carries it. */
export const evidenceOf = (
    chip: EvidenceChipView,
    words: string,
    command: Partial<ListRowData>,
    offered: string | undefined,
): ConceptEvidence => ({
    chip,
    // a note is a sentence of its own under the row title, so it starts with a capital
    note: words.charAt(0).toLocaleUpperCase("vi") + words.slice(1),
    command: command.action !== undefined && command.action.label === offered ? {} : command,
})

/** The evidence that is only read, its result and its note, as facts on the ground. */
export const evidenceFactsOf = (all: ReadonlyArray<ConceptEvidence>): ReadonlyArray<DescriptionListItem> =>
    all
        .filter((each) => each.command.action === undefined)
        .map((each) => ({
            id: each.chip.id,
            term: each.chip.label,
            description: (
                <Stack gap="identity">
                    <StateMark state={each.chip.runState} label={each.chip.state} />
                    {each.note === "" ? null : <Text tone="muted">{each.note}</Text>}
                </Stack>
            ),
        }))

/** The evidence that has a command, as rows of the list beside the code address and the lesson. */
export const evidenceRowsOf = (all: ReadonlyArray<ConceptEvidence>): ReadonlyArray<ListRowData> =>
    all
        .filter((each) => each.command.action !== undefined)
        .map((each) => ({
            id: each.chip.id,
            title: each.chip.label,
            ...(each.chip.runState === undefined
                ? { description: [each.chip.state, each.note].filter(Boolean).join(" · ") }
                : {
                      ...(each.note === "" ? {} : { description: each.note }),
                      badges: [{ label: each.chip.state, state: each.chip.runState }],
                  }),
            ...each.command,
        }))

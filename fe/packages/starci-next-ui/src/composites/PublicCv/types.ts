import type { DataSlot, SlotLabels } from "../SlotView"

/** One signed line of a public CV as it is drawn: the sentence, where it came from and the trail of trust under it. */
export type PublicCvLineView = {
    /** The public verification code, also the key of the row. */
    readonly id: string
    /** The signed sentence, without markdown marks. */
    readonly title: string
    /** The source id the filter chips select by: essentials, projects, harness, incidents or practice. */
    readonly sourceId: string
    /** The words of the source. */
    readonly sourceLabel: string
    /** What the line is about; empty when the catalog names no subject. */
    readonly subject: string
    /** The first signal: the kinds of proof the line rests on, in words. */
    readonly proofText: string
    /** The last signal: who signed and when, in words; never a name. */
    readonly signText: string
    /** The code shown beside the link. */
    readonly code: string
    /** The verification page of the code. */
    readonly verifyHref: string
}

/** One source chip with the number of lines it holds. */
export type PublicCvSourceView = {
    readonly id: string
    readonly label: string
    readonly count: number
}

/** One key figure of the CV: its words and its count. */
export type PublicCvFigureView = {
    readonly id: string
    readonly term: string
    readonly value: number
}

/** The public CV as it is drawn: whose it is, the event line and the lines that show now. */
export type PublicCvScreenView = {
    readonly name: string
    readonly avatarUrl: string | null
    /** The newest signing date, said after who verified the CV; empty while no line is signed. */
    readonly facts: string
    /** How many lines the CV holds in all. */
    readonly total: number
    /** The key figures: the signed lines, then the lines of each source group; never a score. */
    readonly figures: ReadonlyArray<PublicCvFigureView>
    /** The source chips, once the lines come from two sources or more; empty below that. */
    readonly sources: ReadonlyArray<PublicCvSourceView>
    /** The lines that show now: the chosen source, up to the limit. */
    readonly lines: ReadonlyArray<PublicCvLineView>
    /** How many matching lines the limit still hides. */
    readonly hidden: number
    /** The words of the button that shows more, with the hidden count. */
    readonly moreLabel: string
    /** The line under a short list that says the CV grows as lines are signed, or empty when the list is not short. */
    readonly growNote: string
    /** What holds for every line, said once under the list title: the AI grading, and the proof when the lines share it. */
    readonly proofNote: string
}

type PublicCvLabelsStepsItem = { readonly id: string; readonly label: string; readonly description: string }

/** The fixed words of the public CV page. */
export type PublicCvLabels = {
    readonly homeHref: string
    readonly signInHref: string
    readonly verifiedBy: string
    /** Stands in place of {@link verifiedBy} while the CV has no line. */
    readonly unverified: string
    readonly share: string
    readonly linesTitle: string
    readonly note: string
    readonly empty: string
    readonly allSources: string
    readonly sourcesLabel: string
    readonly figuresLabel: string
    readonly verify: string
    readonly whyTitle: string
    readonly steps: ReadonlyArray<PublicCvLabelsStepsItem>
    readonly whyNote: string
    readonly footNote: string
    readonly footCta: string
    readonly notFoundTitle: string
    readonly notFoundDescription: string
    readonly notFoundHome: string
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

type PublicCvShareLabelsTargetsItem = {
    readonly id: string
    readonly label: string
    readonly href: string
    /** The target's own mark, drawn above its name. */
    readonly markSrc: string
}

/** The words and the targets of the share sheet. */
export type PublicCvShareLabels = {
    readonly title: string
    readonly closeLabel: string
    readonly linkLabel: string
    /** The host shown under the preview, as the receiver of the link reads it. */
    readonly previewHost: string
    /** The page's own title, shown under the preview as the receiver reads it. */
    readonly previewTitle: string
    readonly previewAlt: string
    readonly previewFailed: string
    readonly other: string
    readonly targets: ReadonlyArray<PublicCvShareLabelsTargetsItem>
}

/** Resolved view data for {@link PublicCvBase}. */
export interface PublicCvData {
    readonly slot: DataSlot<PublicCvScreenView>
    readonly placeholder: PublicCvScreenView
    readonly slotLabels: SlotLabels
    readonly labels: PublicCvLabels
    readonly share: PublicCvShareLabels
    readonly source: string
    readonly isShareOpen: boolean
    readonly isPhone: boolean
    readonly canShare: boolean
    readonly url: string
    readonly previewSrc: string
    readonly staticsBaseUrl: string
}

/** Actions handled by {@link PublicCvBase}. */
export interface PublicCvHandlers {
    readonly retry: () => void
    readonly chooseSource: (source: string) => void
    readonly showMore: () => void
    readonly setShareOpen: (isOpen: boolean) => void
    readonly shareNative: () => void
}

/** Props for {@link PublicCvBase}. */
export interface PublicCvBaseProps {
    readonly shape: "read" | "notFound"
    readonly props: PublicCvData
    readonly on: PublicCvHandlers
}

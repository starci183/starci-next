import type { EvidenceChipView } from "../ConceptDrawer/types"
import type { ProjectConceptLabels, ProjectConceptView } from "./types"

/** What the note of a row reads. */
interface NoteProps {
    readonly view: ProjectConceptView
    readonly labels: ProjectConceptLabels
}

/** The grade of the last pass, unless the chip of the row already says it. */
const gradeOf = (chip: EvidenceChipView): string => (chip.isProof ? "" : chip.mark)

/** The words under one evidence row: what the probe saw, the score of the code read, or the grade of a pass that is only practice (a proved pass is what its chip says). */
export const noteOf = (props: NoteProps, chip: EvidenceChipView): string => {
    const { view, labels } = props
    if (chip.id === "probe") {
        const failed = view.probeLines.find((line) => !line.passed)
        // the banner above may already say these very words: the row then keeps only its chip
        if (failed !== undefined) return failed.text === view.concept.rejection?.text ? "" : failed.text
        if (view.deployedUrl === "") return labels.probeNoDeploy
        return gradeOf(chip)
    }
    if (chip.id === "code-read") {
        // the page already says the lesson is being written, once, above the list
        if (view.concept.comingSoon) return ""
        if (view.rubric.length > 0) return view.summaries.rubric
    }
    return gradeOf(chip)
}

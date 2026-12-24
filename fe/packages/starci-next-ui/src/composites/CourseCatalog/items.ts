import type { ListRowData } from "@starci/grammar/common"
import { numberLeading } from "../../leaves/Icon"
import type { CourseCatalogLabels, CourseCatalogLessonView } from "./types"

const PROGRESS_STATE = { notStarted: undefined, inProgress: "inProgress", done: "done" } as const

/** A lesson's progress: a chip once it has a run state, plain words before it starts. */
const progressWordsOf = (label: string, state: "inProgress" | "done" | undefined): Partial<ListRowData> =>
    state === undefined ? { meta: { text: label } } : { badges: [{ label, state }] }

/** Maps one catalog lesson into a Grammar list row item. */
export const itemOf = (lesson: CourseCatalogLessonView, labels: CourseCatalogLabels): ListRowData => {
    // What to learn first is the row's supporting line; under a described lesson it stands on its own line.
    const requires = lesson.requires.length === 0 ? undefined : labels.requires(lesson.requires.join(", "))
    const description = lesson.description ?? requires
    const words = {
        id: lesson.id,
        title: lesson.title,
        ...(description === undefined ? {} : { description }),
        ...(lesson.description === undefined || requires === undefined ? {} : { detail: requires }),
    }
    if (lesson.href === undefined) {
        // Not written yet, not locked: the same number as any lesson, and "soon" says why it does not open. A padlock reads as a paywall.
        return { ...words, leading: numberLeading(lesson.position), meta: { text: labels.soon } }
    }
    const progress = lesson.progress
    const state = progress === undefined ? undefined : PROGRESS_STATE[progress.state]
    return {
        ...words,
        leading: numberLeading(lesson.position),
        ...(progress === undefined ? {} : progressWordsOf(labels.progress[progress.state], state)),
        ...(progress?.state === "inProgress" ? { value: labels.progressCases(progress.passed, progress.total) } : {}),
        href: lesson.href,
    }
}

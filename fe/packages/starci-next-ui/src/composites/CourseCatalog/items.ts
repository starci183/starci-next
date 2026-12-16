import type { ListRowData } from "@starci/grammar/common"
import { LockGlyph, numberLeading } from "../../leaves/Icon"
import type { CourseCatalogLabels, CourseCatalogLessonView } from "./types"

const PROGRESS_TONE = { notStarted: "muted", inProgress: "info", done: "success" } as const

/** Maps one catalog lesson into a Grammar list row item. */
export const itemOf = (lesson: CourseCatalogLessonView, labels: CourseCatalogLabels): ListRowData => {
    const words = {
        id: lesson.id,
        title: lesson.title,
        ...(lesson.description === undefined ? {} : { description: lesson.description }),
        ...(lesson.requires.length === 0 ? {} : { detail: labels.requires(lesson.requires.join(", ")) }),
    }
    if (lesson.href === undefined) {
        return { ...words, leading: { icon: LockGlyph }, badges: [{ label: labels.soon, tone: "muted" as const }] }
    }
    const progress = lesson.progress
    return {
        ...words,
        leading: numberLeading(lesson.position),
        ...(progress === undefined
            ? {}
            : { badges: [{ label: labels.progress[progress.state], tone: PROGRESS_TONE[progress.state] }] }),
        ...(progress?.state === "inProgress" ? { value: labels.progressCases(progress.passed, progress.total) } : {}),
        href: lesson.href,
    }
}

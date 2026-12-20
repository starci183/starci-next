import { isRecord } from "@modules/platform/primitives"
import { sourceArchiveOf, type LessonSourceCode } from "./lesson-source-archive.policy"

/** One live lesson version as the import announces it. */
export interface LessonRunnableSource {
    /** Id of the lesson. */
    readonly lessonId: string
    /** The content version (the commit) of the live lesson. */
    readonly version: string
    /** The Essentials definition of the Vietnamese document, absent for a lesson that is not an Essentials lesson. */
    readonly essential: unknown
    /** The files of `source/`, absent when the lesson ships none. */
    readonly sourceCode?: ReadonlyArray<LessonSourceCode> | undefined
    /** The files of `bugs/source/`, absent when the lesson ships none. */
    readonly bugsCode?: ReadonlyArray<LessonSourceCode> | undefined
}

/** The objects one announcement stores before it names them: the Essentials definition as JSON and the tarballs. */
export interface LessonRunnableUpload {
    /** Id of the lesson. */
    readonly lessonId: string
    /** The content version (the commit) of the live lesson. */
    readonly version: string
    /** The Essentials definition as UTF-8 JSON bytes. */
    readonly essential: Uint8Array
    /** The gzip tarball of `source/`, or null when the lesson ships none. */
    readonly source: Uint8Array | null
    /** The gzip tarball of the bug pack, or null when the lesson ships none. */
    readonly bugs: Uint8Array | null
}

/** The announcement of a runnable lesson, or null for a lesson that is not runnable. */
export type MaybeLessonRunnableUpload = LessonRunnableUpload | null

const archiveOf = (code: ReadonlyArray<LessonSourceCode> | undefined): Uint8Array | null =>
    code === undefined || code.length === 0 ? null : sourceArchiveOf(code).content

/**
 * What announcing a live lesson version stores: its Essentials definition (the Vietnamese document, the one the relay runs) and the
 * tarballs of `source/` and of the bug pack, cut as the lesson's own download cuts them. A lesson with no Essentials definition is
 * not runnable on a learner's machine and is announced to nobody (null).
 */
export const lessonRunnableUploadOf = (lesson: LessonRunnableSource): MaybeLessonRunnableUpload => {
    const { essential } = lesson
    if (!isRecord(essential)) return null
    return {
        lessonId: lesson.lessonId,
        version: lesson.version,
        essential: Buffer.from(JSON.stringify(essential), "utf8"),
        source: archiveOf(lesson.sourceCode),
        bugs: archiveOf(lesson.bugsCode),
    }
}

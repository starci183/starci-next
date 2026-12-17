import { createHash } from "node:crypto"
import { contentHashOf } from "./course-lab-record.policy"
import {
    courseLabFileListSchema,
    courseLabFilesMetaSchema,
    courseLabFilesRecordSchema,
    type CourseLabFileEntry,
    type CourseLabFilesMeta,
    type CourseLabFilesRecord,
} from "./course-lab-files.schema"

export { COURSE_LAB_FILES_SCHEMA } from "./course-lab-files.schema"
export type { CourseLabFileEntry, CourseLabFilesMeta, CourseLabFilesRecord }

/** Why a record was refused: its shape, its key, or a file that could leak. */
export type CourseLabFilesRefusal = "COURSE_LAB_FILES_RECORD_INVALID" | "COURSE_LAB_FILES_KEY_MISMATCH"

/** The answer of the record check: the record, or the code that refuses it. */
export type CourseLabFilesCheck =
    | { readonly ok: true; readonly record: CourseLabFilesRecord }
    | { readonly ok: false; readonly refusal: CourseLabFilesRefusal }

const unique = (values: ReadonlyArray<string>): boolean => new Set(values).size === values.length

const sha256Of = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex")

const hashesValid = (files: ReadonlyArray<CourseLabFileEntry>): boolean =>
    files.every((file) => file.sha256 === sha256Of(file.text))

/** True when a path lies strictly under a folder written with its trailing slash. */
const under = (path: string, folder: string): boolean => path.startsWith(folder) && path.length > folder.length

/**
 * True when every list names each path once, every hash matches its text, every hidden file lies under the grader's folder,
 * no file of a learner cut (the checkout and the NestJS version) lies under it or under `hidden/`, and each cell id is unique.
 */
const consistent = (record: CourseLabFilesRecord): boolean => {
    const folder = record.grader.into
    const cuts = [record.source, record.framework.nestjs]
    const allLists = [record.source, record.framework.nestjs, record.hidden]
    if (!allLists.every((files) => unique(files.map((file) => file.path)) && hashesValid(files))) return false
    if (!record.hidden.every((file) => under(file.path, folder))) return false
    if (cuts.some((files) => files.some((file) => under(file.path, folder) || file.path.split("/")[0] === "hidden")))
        return false
    return unique(record.grader.cells.map((cell) => cell.id))
}

/**
 * Judges the record a seed standard carries for one lab's files: its shape (every hash the text's own), the key equal to the lesson id
 * (a mismatch is refused, never renamed) and the leak guards of `consistent`.
 */
export const courseLabFilesCheckOf = (key: string, value: unknown): CourseLabFilesCheck => {
    const parsed = courseLabFilesRecordSchema.safeParse(value)
    if (!parsed.success || !consistent(parsed.data)) {
        return { ok: false, refusal: "COURSE_LAB_FILES_RECORD_INVALID" }
    }
    if (parsed.data.lessonId !== key) return { ok: false, refusal: "COURSE_LAB_FILES_KEY_MISMATCH" }
    return { ok: true, record: parsed.data }
}

/** The SHA-256 (hex) of the canonical JSON of the record: the identity of its content. */
export const courseLabFilesHashOf = (record: CourseLabFilesRecord): string => contentHashOf(record)

/** The files of one cut as a stored slice holds them (a json array of `{path, sha256, text}`), or null when it is not a sound list. */
export const courseLabFileListOf = (value: unknown): ReadonlyArray<CourseLabFileEntry> | null => {
    const parsed = courseLabFileListSchema.safeParse(value)
    if (!parsed.success) return null
    return unique(parsed.data.map((file) => file.path)) && hashesValid(parsed.data) ? parsed.data : null
}

/** The facts of a stored files record without its files, or null when they are not sound. */
export const courseLabFilesMetaOf = (value: unknown): CourseLabFilesMeta | null => {
    const parsed = courseLabFilesMetaSchema.safeParse(value)
    return parsed.success ? parsed.data : null
}

import { z } from "zod"

/** The `schema` of a lab files record of the seed standard, when a record names it. */
export const COURSE_LAB_FILES_SCHEMA = "starci-next-seed-standard/essentials-lab-files@1"

const PATH_MAX = 300
const TEXT_MAX = 4000
const FILE_TEXT_MAX = 2_000_000
const LIST_MAX = 2000

/** One file of a cut as the record holds it. */
export interface CourseLabFileEntry {
    readonly path: string
    readonly sha256: string
    readonly text: string
    readonly [key: string]: unknown
}

/** One cell of the grader matrix. */
export interface CourseLabGraderCell {
    readonly id: string
    readonly step: string
    readonly fault: string
    readonly [key: string]: unknown
}

/** Grader config in a lab files record. */
export interface CourseLabFilesGrader {
    readonly command: string
    readonly into: string
    readonly cells: ReadonlyArray<CourseLabGraderCell>
    readonly report?: string | undefined
    readonly [key: string]: unknown
}

/** Test command config in a lab files record. */
export interface CourseLabFilesTest {
    readonly command: string
    readonly cases: string
    readonly report: string
    readonly timeoutMs: number
    readonly install?: string | undefined
    readonly [key: string]: unknown
}

/** Framework cuts in a lab files record. */
export interface CourseLabFilesFramework {
    readonly nestjs: ReadonlyArray<CourseLabFileEntry>
    readonly [key: string]: unknown
}

/** One lab files record, validated. */
export interface CourseLabFilesRecord {
    readonly schema?: typeof COURSE_LAB_FILES_SCHEMA | undefined
    readonly lessonId: string
    readonly base: string
    readonly test: CourseLabFilesTest
    readonly grader: CourseLabFilesGrader
    readonly source: ReadonlyArray<CourseLabFileEntry>
    readonly framework: CourseLabFilesFramework
    readonly hidden: ReadonlyArray<CourseLabFileEntry>
    readonly [key: string]: unknown
}

/** The facts of a files record the contract needs, and no file. */
export interface CourseLabFilesMeta {
    readonly base: string
    readonly test: CourseLabFilesTest
    readonly grader: CourseLabFilesGrader
    readonly nestjsFiles: number
}

const slug = z
    .string()
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]*$/u)

const fileEntrySchema = z.looseObject({
    path: z
        .string()
        .min(1)
        .max(PATH_MAX)
        .refine(
            (path) =>
                !path.startsWith("/") &&
                !path.includes("\\") &&
                !path.split("/").some((part) => part === ".." || part === "." || part === "" || part === ".git"),
            "a relative posix path",
        ),
    sha256: z
        .string()
        .length(64)
        .regex(/^[0-9a-f]{64}$/u),
    text: z.string().max(FILE_TEXT_MAX),
})

/** Schema for a list of lab file entries. */
export const courseLabFileListSchema: z.ZodType<ReadonlyArray<CourseLabFileEntry>> = z
    .array(fileEntrySchema)
    .max(LIST_MAX)

const graderSchema = z.looseObject({
    command: z.string().min(1).max(TEXT_MAX),
    into: z
        .string()
        .max(PATH_MAX)
        .regex(/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*\/$/u),
    cells: z.array(z.looseObject({ id: slug, step: slug, fault: slug })).min(1).max(LIST_MAX),
    report: z
        .string()
        .max(PATH_MAX)
        .regex(/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/u)
        .optional(),
})

const testSchema = z.looseObject({
    command: z.string().min(1).max(TEXT_MAX),
    cases: z
        .string()
        .max(TEXT_MAX)
        .refine((command) => command.includes("{ids}"), "a cases command that contains {ids}"),
    report: z.string().min(1).max(PATH_MAX),
    timeoutMs: z.number().int().min(1000).max(3_600_000),
    install: z
        .string()
        .max(400)
        .regex(/^[^\r\n\0]{1,400}$/u)
        .optional(),
})

/** Schema for a lab files record. */
export const courseLabFilesRecordSchema: z.ZodType<CourseLabFilesRecord> = z.looseObject({
    schema: z.literal(COURSE_LAB_FILES_SCHEMA).optional(),
    lessonId: slug,
    base: z.string().min(1).max(TEXT_MAX),
    test: testSchema,
    grader: graderSchema,
    source: z.array(fileEntrySchema).min(1).max(LIST_MAX),
    framework: z.looseObject({ nestjs: z.array(fileEntrySchema).max(LIST_MAX).default([]) }),
    hidden: z.array(fileEntrySchema).max(LIST_MAX),
})

/** Schema for lab files metadata without files. */
export const courseLabFilesMetaSchema: z.ZodType<CourseLabFilesMeta> = z.object({
    base: z.string().min(1).max(TEXT_MAX),
    test: testSchema,
    grader: graderSchema,
    nestjsFiles: z.number().int().min(0),
})

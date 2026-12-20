import { z } from "zod"

/** The `schema` of a lab files record of the seed standard, when a record names it. */
export const COURSE_LAB_FILES_SCHEMA = "starci-next-seed-standard/essentials-lab-files@1"

const PATH_MAX = 300
const TEXT_MAX = 4000
const FILE_TEXT_MAX = 2_000_000
const LIST_MAX = 2000

/** One file of a cut as the record holds it. */
export interface CourseLabFileEntry {
    /** The file path relative to the cut root, with forward slashes and no leading slash or parent segment. */
    readonly path: string
    /** The lowercase hex SHA-256 of the file text, checked against the text when the record is judged. */
    readonly sha256: string
    /** The full file contents, at most 2,000,000 characters. */
    readonly text: string
    readonly [key: string]: unknown
}

/** One cell of the grader matrix. */
export interface CourseLabGraderCell {
    /** The slug identifying this matrix cell. */
    readonly id: string
    /** The step axis of the grader matrix that this cell grades. */
    readonly step: string
    /** The fault axis of the grader matrix that this cell grades, a slug naming the mistake. */
    readonly fault: string
    readonly [key: string]: unknown
}

/** Grader config in a lab files record. */
export interface CourseLabFilesGrader {
    /** The shell command that runs the grader, required and at most 4000 characters. */
    readonly command: string
    /** The folder, ending in a slash, under which the hidden grader files are written. */
    readonly into: string
    /** The matrix cells the grader reports on, at least one. */
    readonly cells: ReadonlyArray<CourseLabGraderCell>
    /** The optional path, relative to the cut root, of the report file the grader writes. */
    readonly report?: string | undefined
    readonly [key: string]: unknown
}

/** Test command config in a lab files record. */
export interface CourseLabFilesTest {
    /** The shell command that runs the test suite, required and at most 4000 characters. */
    readonly command: string
    /** The command that runs a chosen set of test cases; it must contain the {ids} placeholder. */
    readonly cases: string
    /** The path of the test report file the test command produces. */
    readonly report: string
    /** How long a test run may take, in milliseconds, between 1000 and 3600000. */
    readonly timeoutMs: number
    /** The optional single-line shell command that installs dependencies before the tests run. */
    readonly install?: string | undefined
    readonly [key: string]: unknown
}

/** Framework cuts in a lab files record. */
export interface CourseLabFilesFramework {
    /** The NestJS framework cut files, empty when the record carries none. */
    readonly nestjs: ReadonlyArray<CourseLabFileEntry>
    readonly [key: string]: unknown
}

/** One lab files record, validated. */
export interface CourseLabFilesRecord {
    /** The schema tag of this record format, equal to the lab files schema constant when given. */
    readonly schema?: typeof COURSE_LAB_FILES_SCHEMA | undefined
    /** The slug of the lesson this lab files record belongs to. */
    readonly lessonId: string
    /** The base rung text the learner starts from, a required string at most 4000 characters. */
    readonly base: string
    /** The test command config of the lab. */
    readonly test: CourseLabFilesTest
    /** The grader config of the lab. */
    readonly grader: CourseLabFilesGrader
    /** The files the learner sees and works in, at least one. */
    readonly source: ReadonlyArray<CourseLabFileEntry>
    /** The framework cuts the lab ships with. */
    readonly framework: CourseLabFilesFramework
    /** The files only the grader sees, each under the grader's folder. */
    readonly hidden: ReadonlyArray<CourseLabFileEntry>
    readonly [key: string]: unknown
}

/** The facts of a files record the contract needs, and no file. */
export interface CourseLabFilesMeta {
    /** The base rung text of the record, as the full record stores it. */
    readonly base: string
    /** The test command config of the record, without any files. */
    readonly test: CourseLabFilesTest
    /** The grader config of the record, without any files. */
    readonly grader: CourseLabFilesGrader
    /** How many NestJS framework files the full record carries, a whole number of zero or more. */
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

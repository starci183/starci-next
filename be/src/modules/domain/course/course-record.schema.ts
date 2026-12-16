import { z } from "zod"
import { COURSE_COURSE_SCHEMA } from "./course-catalog.contracts"

const TEXT_MAX = 4000
const LIST_MAX = 500

/** Localized text pair in a course record. */
export interface CourseRecordLocalized {
    readonly vi: string
    readonly en: string
    readonly [key: string]: unknown
}

/** System node in a course record. */
export interface CourseRecordNode {
    readonly id: string
    readonly service?: string | undefined
    readonly label: CourseRecordLocalized
    readonly role: CourseRecordLocalized
    readonly [key: string]: unknown
}

/** System edge in a course record. */
export interface CourseRecordEdge {
    readonly from: string
    readonly to: string
    readonly [key: string]: unknown
}

/** Lesson entry in a course record. */
export interface CourseRecordLesson {
    readonly id: string
    readonly node: string
    readonly concept: string
    readonly terms: ReadonlyArray<string>
    readonly [key: string]: unknown
}

/** Lab metadata in a course record. */
export interface CourseRecordLab {
    readonly name: string
    readonly [key: string]: unknown
}

/** System map in a course record. */
export interface CourseRecordSystem {
    readonly nodes: ReadonlyArray<CourseRecordNode>
    readonly edges: ReadonlyArray<CourseRecordEdge>
    readonly [key: string]: unknown
}

/** One course record, validated. */
export interface CourseRecord {
    readonly schema?: typeof COURSE_COURSE_SCHEMA | undefined
    readonly id: string
    readonly status: string
    readonly author: string
    readonly title: CourseRecordLocalized
    readonly summary: CourseRecordLocalized
    readonly description?: CourseRecordLocalized | undefined
    readonly order?: number | undefined
    readonly lab: CourseRecordLab
    readonly system: CourseRecordSystem
    readonly lessons: ReadonlyArray<CourseRecordLesson>
    readonly [key: string]: unknown
}

const slug = z
    .string()
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]*$/u)

const localized = z.looseObject({
    vi: z.string().min(1).max(TEXT_MAX),
    en: z.string().min(1).max(TEXT_MAX),
})

const nodeSchema = z.looseObject({
    id: slug,
    service: z.string().min(1).max(TEXT_MAX).optional(),
    label: localized,
    role: localized,
})

const edgeSchema = z.looseObject({ from: slug, to: slug })

const lessonSchema = z.looseObject({
    id: slug,
    node: slug,
    concept: z.string().min(1).max(TEXT_MAX),
    terms: z.array(z.string().min(1).max(TEXT_MAX)).max(LIST_MAX),
})

/** Schema for one course record. */
export const courseRecordSchema: z.ZodType<CourseRecord> = z.looseObject({
    schema: z.literal(COURSE_COURSE_SCHEMA).optional(),
    id: slug,
    status: z.string().min(1).max(TEXT_MAX),
    author: z.string().min(1).max(TEXT_MAX),
    title: localized,
    summary: localized,
    description: localized.optional().catch(undefined),
    order: z.number().int().positive().optional().catch(undefined),
    lab: z.looseObject({ name: z.string().min(1).max(TEXT_MAX) }),
    system: z.looseObject({
        nodes: z.array(nodeSchema).max(LIST_MAX),
        edges: z.array(edgeSchema).max(LIST_MAX),
    }),
    lessons: z.array(lessonSchema).max(LIST_MAX),
})

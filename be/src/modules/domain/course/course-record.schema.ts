import { z } from "zod"
import { COURSE_COURSE_SCHEMA } from "./course-catalog.contracts"

const TEXT_MAX = 4000
const LIST_MAX = 500

/** Localized text pair in a course record. */
export interface CourseRecordLocalized {
    /** The Vietnamese wording of the text. */
    readonly vi: string
    /** The English wording of the text. */
    readonly en: string
    readonly [key: string]: unknown
}

/** System node in a course record. */
export interface CourseRecordNode {
    /** The slug that the map's edges and the lessons' node fields use to name this node. */
    readonly id: string
    /** The service this node stands for when it is one of the lab's services; absent for a node that is not. */
    readonly service?: string | undefined
    /** The node name in both languages. */
    readonly label: CourseRecordLocalized
    /** What the node does, in both languages. */
    readonly role: CourseRecordLocalized
    readonly [key: string]: unknown
}

/** System edge in a course record. */
export interface CourseRecordEdge {
    /** The slug of the calling node. */
    readonly from: string
    /** The slug of the called node. */
    readonly to: string
    readonly [key: string]: unknown
}

/** Lesson entry in a course record. */
export interface CourseRecordLesson {
    /** The slug identifying the lesson, also the key of its lab record. */
    readonly id: string
    /** The slug of the system node the lesson draws on. */
    readonly node: string
    /** The concept id the lesson teaches, matched against the lab's allowed terms. */
    readonly concept: string
    /** The term strings the lesson's words may name, each non-empty and at most 4000 characters. */
    readonly terms: ReadonlyArray<string>
    readonly [key: string]: unknown
}

/** Lab metadata in a course record. */
export interface CourseRecordLab {
    /** The lab's name as the record stores it, required and non-empty. */
    readonly name: string
    readonly [key: string]: unknown
}

/** System map in a course record. */
export interface CourseRecordSystem {
    /** The services and databases the course's system map draws. */
    readonly nodes: ReadonlyArray<CourseRecordNode>
    /** The calls drawn between the nodes of the system map. */
    readonly edges: ReadonlyArray<CourseRecordEdge>
    readonly [key: string]: unknown
}

/** One course record, validated. */
export interface CourseRecord {
    /** The schema tag of this record format, equal to the course schema constant when given. */
    readonly schema?: typeof COURSE_COURSE_SCHEMA | undefined
    /** The course slug, the key the record is stored and listed under. */
    readonly id: string
    /** The status text the record carries, stored as written. */
    readonly status: string
    /** The author the record names, stored as written. */
    readonly author: string
    /** The course title in both languages. */
    readonly title: CourseRecordLocalized
    /** A short summary of the course in both languages. */
    readonly summary: CourseRecordLocalized
    /** A longer one-sentence description in both languages; absent means the catalog falls back to the summary. */
    readonly description?: CourseRecordLocalized | undefined
    /** The course's 1-based place in the concept graph's teaching order; absent lists the course last. */
    readonly order?: number | undefined
    /** The lab metadata of the course. */
    readonly lab: CourseRecordLab
    /** The system map that the course's intro draws. */
    readonly system: CourseRecordSystem
    /** The course's lessons in teaching order. */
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

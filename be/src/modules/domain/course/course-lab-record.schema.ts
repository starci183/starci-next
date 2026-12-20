import { z } from "zod"
import { COURSE_HINT_LEVELS, COURSE_LAB_SCHEMA } from "./course-lab.contracts"
import {
    PRODUCTION_SHOWS,
    REFERENCE_VARIANT_STATUSES,
    type AfterRunBeforeAfter,
    type CourseLabPredict,
    type CourseLabRecord,
    type FullBeforeAfter,
} from "./course-lab-record.contracts"
import {
    AUDIT_FINDING_KINDS,
    AUDIT_FINDING_STATUSES,
    AUDIT_IMPACTS,
    AUDIT_PAGES,
    AUDIT_VERDICTS,
    type CourseLabAudit,
} from "./course-lab-record-audit.contracts"
import type { FlexTextValue } from "./course-lab-record-text.contracts"

const TEXT_MAX = 4000
const LONG_TEXT_MAX = 200_000
const LIST_MAX = 500
const MAP_MAX = 200

const text = z.string().min(1).max(TEXT_MAX)
const longText = z.string().max(LONG_TEXT_MAX)
const slug = z
    .string()
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]*$/u)

const flexText = z
    .union([text, z.looseObject({ vi: text, en: text.optional() })])
    .transform((value): FlexTextValue =>
        typeof value === "string"
            ? { vi: value }
            : { vi: value.vi, ...(value.en === undefined ? {} : { en: value.en }) },
    )

const localized = z.looseObject({ vi: text, en: text })
const roleText = z.looseObject({ vi: text, en: text.optional() })
const chaos = z
    .record(text, z.union([z.string().max(TEXT_MAX), z.number(), z.boolean()]))
    .refine((entries) => Object.keys(entries).length <= MAP_MAX)
const focus = z.looseObject({ file: text, lines: z.array(z.number().int().min(1)).max(LIST_MAX) })

/** Schema for a full before/after block. */
export const beforeAfterSchema: z.ZodType<FullBeforeAfter> = z.looseObject({
    before: z.looseObject({
        steps: z.array(text).min(1).max(LIST_MAX),
        result: text,
        damage: text,
    }),
    after: z.looseObject({
        steps: z.array(text).min(1).max(LIST_MAX),
        result: text,
        gain: text,
    }),
    fix: text.optional(),
    idea: text,
})

/** Schema for a short after-run block on a happy case. */
export const afterRunSchema: z.ZodType<AfterRunBeforeAfter> = z.looseObject({
    before: z.looseObject({ damage: text }),
    idea: text,
})

/** Schema for a prediction block. */
export const predictSchema: z.ZodType<CourseLabPredict> = z.looseObject({
    question: flexText,
    options: z.array(z.looseObject({ id: slug, text: flexText })).min(2).max(5),
    answer: slug,
    why: flexText,
})

const happyCase = z.looseObject({
    id: slug,
    title: localized,
    chaos,
    invariants: z.array(text).max(LIST_MAX),
    ref: text.optional(),
    hasReference: z.boolean().optional(),
    hints: z.array(roleText).max(COURSE_HINT_LEVELS).optional(),
    focus: focus.optional(),
    situation: flexText.optional(),
    beforeAfter: z.union([beforeAfterSchema, afterRunSchema]).optional(),
    predict: predictSchema.optional(),
})

const unhappyCase = z.looseObject({
    id: slug,
    title: localized,
    chaos,
    invariants: z.array(text).max(LIST_MAX),
    teaches: text,
    question: flexText.optional(),
    recap: z.looseObject({ did: flexText, gain: flexText, en: text }).optional(),
    hints: z.array(roleText).max(COURSE_HINT_LEVELS),
    hasReference: z.boolean(),
    ref: text.optional(),
    focus: focus.optional(),
    situation: flexText.optional(),
    beforeAfter: beforeAfterSchema.optional(),
    predict: predictSchema.optional(),
})

const rung = z.looseObject({ tag: text, content: longText })

const service = z.looseObject({
    id: text,
    port: z.number().int().min(1).max(65535),
    db: text.optional(),
    uses: z.array(text).max(LIST_MAX).default([]),
    role: roleText,
    icon: text.optional(),
})

const chaosLabel = z.looseObject({ id: text, label: localized })
const dep = z.looseObject({ id: text, image: text, role: roleText, icon: text.optional() })

const productionRepo = z.looseObject({
    repo: text,
    lang: text,
    checked: text.optional(),
    files: z.array(z.looseObject({ path: text, url: text })).min(1).max(LIST_MAX),
    shows: z.record(text, z.enum(PRODUCTION_SHOWS)).refine((entries) => Object.keys(entries).length <= MAP_MAX),
    note: flexText,
})

const reference = z.looseObject({
    repo: text,
    commit: z
        .string()
        .length(40)
        .regex(/^[0-9a-f]{40}$/u),
    lang: text,
    url: text,
    checked: text,
    command: text,
    note: localized,
    variants: z
        .array(
            z.looseObject({
                lang: text,
                label: text,
                status: z.enum(REFERENCE_VARIANT_STATUSES),
                folder: text,
            }),
        )
        .min(1)
        .max(LIST_MAX),
    stack: z.array(text).max(LIST_MAX),
    libs: z.array(text).max(LIST_MAX),
})

const auditCase = z.looseObject({
    id: text,
    kind: z.enum(["happy", "unhappy"]),
    title: text,
    now: z.looseObject({
        situation: longText.optional(),
        question: longText.optional(),
        conditions: z.array(text).max(LIST_MAX).optional(),
        hints: z.array(text).max(LIST_MAX).optional(),
    }),
    expected: z
        .array(z.looseObject({ file: text, diff: longText.min(1), what: text }))
        .max(LIST_MAX)
        .optional(),
    thinking: z.looseObject({
        learns: text,
        shift: text,
        interview: text,
        impact: z.enum(AUDIT_IMPACTS),
        mechanical: z.boolean(),
        mechanicalWhy: longText.optional(),
    }),
    guess: longText.optional(),
    verdict: z.enum(AUDIT_VERDICTS),
    note: text,
})

/** Schema for an audit block. */
export const auditSchema: z.ZodType<CourseLabAudit> = z.looseObject({
    checked: text,
    reader: text,
    prerequisites: z.array(text).max(LIST_MAX).optional(),
    pages: z
        .array(z.looseObject({ page: z.enum(AUDIT_PAGES), verdict: z.enum(AUDIT_VERDICTS), note: text }))
        .max(LIST_MAX),
    findings: z
        .array(
            z.looseObject({
                id: text,
                page: z.enum(AUDIT_PAGES),
                kind: z.enum(AUDIT_FINDING_KINDS),
                quote: text,
                why: text,
                fix: text,
                rank: z.number().int().min(1).max(5).optional(),
                status: z.enum(AUDIT_FINDING_STATUSES).optional(),
            }),
        )
        .max(LIST_MAX),
    cases: z.array(auditCase).max(LIST_MAX).optional(),
})

const hook = z.looseObject({
    title: flexText.optional(),
    when: flexText.optional(),
    asker: localized.optional(),
    scene: flexText,
    question: flexText,
    stuck: flexText,
    pushback: flexText.optional(),
    promise: flexText,
})

const outcome = z.looseObject({ can: flexText, case: text.optional() })
const recall = z.looseObject({ title: flexText, paragraphs: z.array(flexText).min(1).max(LIST_MAX) })
const termNote = z.looseObject({ vi: text, en: text.optional(), named: z.boolean().optional() })
const closing = z.looseObject({ beyond: flexText, answer: flexText })
const endpoint = z.looseObject({ method: text, path: text })

const architectureRequest = z.looseObject({
    n: z.number().int().min(1),
    from: text,
    to: text,
    method: text,
    path: text,
    does: flexText,
    undo: endpoint.nullable().optional(),
})

const excerpt = z.looseObject({ from: z.number().int().min(1), to: z.number().int().min(1) })
const mark = z.looseObject({ line: z.number().int().min(1), request: z.number().int().min(1) })

const learnerFileEntry = z.looseObject({
    path: text,
    role: flexText,
    excerpt: excerpt.optional(),
    marks: z.array(mark).max(LIST_MAX).optional(),
})

const architecture = z.looseObject({
    flow: z
        .array(z.looseObject({ vi: text, en: text.optional(), icon: text }))
        .min(1)
        .max(LIST_MAX),
    requests: z.array(architectureRequest).min(1).max(LIST_MAX),
    tables: z.record(text, z.array(text).max(LIST_MAX)).refine((entries) => Object.keys(entries).length <= MAP_MAX),
    why: flexText,
    learner: z.looseObject({
        now: flexText.optional(),
        excerpt,
        marks: z.array(mark).max(LIST_MAX),
        files: z.array(learnerFileEntry).min(1).max(3).optional(),
    }),
})

/** Schema for a lab@2 record. */
export const labRecordSchema: z.ZodType<CourseLabRecord> = z.looseObject({
    schema: z.literal(COURSE_LAB_SCHEMA).optional(),
    lessonId: slug,
    lab: text,
    concept: text,
    requires: z.array(text).max(LIST_MAX),
    allowedTerms: z.array(z.looseObject({ id: text, term: text })).max(LIST_MAX),
    stack: z.looseObject({
        language: text,
        runtime: text,
        test: text,
        host: text.optional(),
        services: z.array(service).min(1).max(LIST_MAX),
        deps: z.array(dep).max(LIST_MAX),
    }),
    learnerFile: text,
    invariants: z.record(text, localized).refine((entries) => Object.keys(entries).length <= MAP_MAX),
    happy: z.array(happyCase).min(1).max(LIST_MAX),
    unhappy: z.array(unhappyCase).max(LIST_MAX),
    grader: z.looseObject({
        matrix: z.looseObject({
            steps: z.array(text).min(1).max(LIST_MAX),
            faults: z.array(text).min(1).max(LIST_MAX),
        }),
    }),
    framework: z
        .looseObject({
            nestjs: z.looseObject({
                map: z.array(z.looseObject({ from: text, to: text })).max(LIST_MAX),
            }),
        })
        .optional(),
    hook: hook.optional(),
    terms: z.record(text, termNote).refine((entries) => Object.keys(entries).length <= MAP_MAX).optional(),
    outcomes: z.array(outcome).max(LIST_MAX).optional(),
    recall: recall.optional(),
    closing: closing.optional(),
    production: z.array(productionRepo).max(LIST_MAX).optional(),
    reference: reference.optional(),
    audit: auditSchema.optional(),
    chaos: z.array(chaosLabel).max(LIST_MAX).optional(),
    architecture: architecture.optional(),
    rungs: z.array(rung).max(LIST_MAX).optional(),
})

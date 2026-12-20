import { createHash } from "node:crypto"
import { isRecord } from "@modules/platform/primitives"
import type {
    AfterRunBeforeAfter,
    CourseLabPredict,
    CourseLabRecord,
    FullBeforeAfter,
} from "./course-lab-record.contracts"
import type { CourseLabAudit } from "./course-lab-record-audit.contracts"
import {
    afterRunSchema,
    auditSchema,
    beforeAfterSchema,
    labRecordSchema,
    predictSchema,
} from "./course-lab-record.schema"

export {
    AUDIT_FINDING_KINDS,
    AUDIT_FINDING_STATUSES,
    AUDIT_IMPACTS,
    AUDIT_PAGES,
    AUDIT_VERDICTS,
} from "./course-lab-record-audit.contracts"
export { PRODUCTION_SHOWS, REFERENCE_VARIANT_STATUSES } from "./course-lab-record.contracts"
export type { CourseLabRecord, FullBeforeAfter }

/** The characters of the content hash a version label keeps: a standard names a lab by its lesson id and a version by what it holds. */
export const COURSE_LAB_LABEL_LENGTH = 12

/** True for the full before and after (it has an "after" half), false for a happy case's short block. */
export const isFullBeforeAfter = (value: FullBeforeAfter | AfterRunBeforeAfter): value is FullBeforeAfter =>
    "after" in value

/** True when a parsed prediction is usable: its option ids are unique and its answer is one of them. */
const predictConsistent = (value: CourseLabPredict): boolean => {
    const ids = value.options.map((each) => each.id)
    return new Set(ids).size === ids.length && ids.includes(value.answer)
}

/** Why a record was refused: its shape, its key, or a reference inside it. */
export type CourseLabRefusal = "COURSE_LAB_RECORD_INVALID" | "COURSE_LAB_KEY_MISMATCH"

/** The answer of the record check: the record, or the code that refuses it. */
export type CourseLabCheck =
    | { readonly ok: true; readonly record: CourseLabRecord }
    | { readonly ok: false; readonly refusal: CourseLabRefusal }

interface IdentifiableCase {
    readonly id: string
}

/** True when a production entry's `shows` has one key for every unhappy case id and no other. */
const showsMatch = (shows: Readonly<Record<string, string>>, unhappy: ReadonlyArray<IdentifiableCase>): boolean => {
    const keys = Object.keys(shows)
    return keys.length === unhappy.length && unhappy.every((each) => each.id in shows)
}

/** True when no two findings, and no two cases, of an audit share an id (the page keys them by it). */
const auditIdsUnique = (audit: CourseLabAudit): boolean => {
    const cases = audit.cases ?? []
    return (
        new Set(audit.findings.map((each) => each.id)).size === audit.findings.length &&
        new Set(cases.map((each) => each.id)).size === cases.length
    )
}

/**
 * True when every case id is unique across both lists, every invariant a case names is declared in the record, and the rungs (when the
 * record has them) name each tag once and hold every case's `ref` (happy or unhappy) past the base rung: a case whose rung is missing, or is the base the
 * learner already has, could never be diffed or reset honestly.
 */
const consistent = (record: CourseLabRecord): boolean => {
    const cases = [...record.happy, ...record.unhappy]
    if (new Set(cases.map((each) => each.id)).size !== cases.length) return false
    if (!cases.every((each) => each.invariants.every((id) => id in record.invariants))) return false
    if (record.chaos !== undefined && new Set(record.chaos.map((each) => each.id)).size !== record.chaos.length) return false
    if (!(record.production ?? []).every((repo) => showsMatch(repo.shows, record.unhappy))) return false
    if (record.rungs === undefined) return true
    const tags = record.rungs.map((each) => each.tag)
    if (new Set(tags).size !== tags.length) return false
    const nonBaseTags = tags.slice(1)
    // A happy case's rung (c0-naive) is past the base too: several normal cases may share it, so only its place is checked.
    return cases.every((each) => each.ref === undefined || nonBaseTags.includes(each.ref))
}

/**
 * The record without its audit when the audit is malformed (owner 2026-11-28: the audit is the editors' note for the dev-only tab, so a typo
 * in it drops the audit alone and never refuses the lesson the learners read on every environment). A well-formed audit is kept as written.
 */
const withoutBadAudit = (value: unknown): unknown => {
    if (!isRecord(value) || !("audit" in value)) return value
    const { audit: written, ...rest } = value
    if (written === undefined) return value
    const checked = auditSchema.safeParse(written)
    return checked.success && auditIdsUnique(checked.data) ? value : rest
}

/** One case list of a record with every malformed `beforeAfter` taken off its case; a list that is not an array is left to the schema. */
const casesWithoutBadBeforeAfter = (cases: unknown, isWellFormed: (value: unknown) => boolean): unknown =>
    Array.isArray(cases)
        ? cases.map((each: unknown) => {
              if (!isRecord(each) || !("beforeAfter" in each)) return each
              const { beforeAfter: written, ...rest } = each
              return written === undefined || isWellFormed(written) ? each : rest
          })
        : cases

/**
 * The record with a malformed `beforeAfter` dropped from the case that carries it (owner 2026-11-28): the block is teaching prose beside
 * the case, so a typo in it drops that block alone and never refuses the lesson. A well-formed block is kept as written.
 */
const withoutBadBeforeAfter = (value: unknown): unknown => {
    if (!isRecord(value)) return value
    // A happy case may carry the short block read after its first run instead of the full before and after.
    return {
        ...value,
        happy: casesWithoutBadBeforeAfter(
            value.happy,
            (written) => beforeAfterSchema.safeParse(written).success || afterRunSchema.safeParse(written).success,
        ),
        unhappy: casesWithoutBadBeforeAfter(value.unhappy, (written) => beforeAfterSchema.safeParse(written).success),
    }
}

/** One case list of a record with every malformed `predict` taken off its case; a list that is not an array is left to the schema. */
const casesWithoutBadPredict = (cases: unknown): unknown =>
    Array.isArray(cases)
        ? cases.map((each: unknown) => {
              if (!isRecord(each) || !("predict" in each)) return each
              const { predict: written, ...rest } = each
              if (written === undefined) return each
              const checked = predictSchema.safeParse(written)
              return checked.success && predictConsistent(checked.data) ? each : rest
          })
        : cases

/**
 * The record with a malformed `predict` dropped from the case that carries it (owner 2026-11-28): the question is a learning aid beside
 * the case, so a typo in it drops that question alone and never refuses the lesson. A well-formed one is kept as written.
 */
const withoutBadPredict = (value: unknown): unknown => {
    if (!isRecord(value)) return value
    return { ...value, happy: casesWithoutBadPredict(value.happy), unhappy: casesWithoutBadPredict(value.unhappy) }
}

/**
 * Judges the record a seed standard carries for one lab: the shape of lab@2, the key equal to the lesson id (a mismatch is refused,
 * never renamed), unique case ids and no case that names an invariant the record does not declare.
 */
export const courseLabCheckOf = (key: string, value: unknown): CourseLabCheck => {
    const parsed = labRecordSchema.safeParse(withoutBadPredict(withoutBadBeforeAfter(withoutBadAudit(value))))
    if (!parsed.success || !consistent(parsed.data)) return { ok: false, refusal: "COURSE_LAB_RECORD_INVALID" }
    if (parsed.data.lessonId !== key) return { ok: false, refusal: "COURSE_LAB_KEY_MISMATCH" }
    return { ok: true, record: parsed.data }
}

const compareEntryKeys = ([left]: [string, unknown], [right]: [string, unknown]): number => {
    if (left < right) return -1
    return left > right ? 1 : 0
}

/** The record with object keys in sorted order at every depth, so two equal records print the same bytes. */
const canonicalOf = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map((item) => canonicalOf(item))
    if (typeof value !== "object" || value === null) return value
    return Object.fromEntries(
        Object.entries(value)
            .sort(compareEntryKeys)
            .map(([name, item]) => [name, canonicalOf(item)]),
    )
}

/** The SHA-256 (hex) of the canonical JSON of a value: the identity of its content. */
export const contentHashOf = (value: unknown): string =>
    createHash("sha256")
        .update(JSON.stringify(canonicalOf(value)), "utf8")
        .digest("hex")

/** The SHA-256 (hex) of the canonical JSON of the record: the identity of its content. */
export const courseLabHashOf = (record: CourseLabRecord): string => contentHashOf(record)

/** The version label of a content hash: its head. */
export const courseLabVersionOf = (hash: string): string => hash.slice(0, COURSE_LAB_LABEL_LENGTH)

/** True for a lesson id the doors accept: a lowercase slug. */
export const courseIdValid = (id: string): boolean => id.length <= 100 && /^[a-z0-9][a-z0-9-]*$/u.test(id)

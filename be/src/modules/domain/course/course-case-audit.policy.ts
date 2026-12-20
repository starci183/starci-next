import type { CourseAuditView } from "./course-lab-audit.contracts"
import type { CourseLabRecord } from "./course-lab-record.policy"

/**
 * The audit as the web sees it (owner 2026-11-28): a stored fact passed as written, every absent part filled (no rank is null, no status is
 * `open`, a missing text is empty), on every page and for every learner; the app alone decides where it shows it (dev only).
 */
export const auditViewOf = (audit: NonNullable<CourseLabRecord["audit"]>): CourseAuditView => ({
    checked: audit.checked,
    reader: audit.reader,
    prerequisites: audit.prerequisites ?? [],
    pages: audit.pages.map((each) => ({ pageId: each.page, verdict: each.verdict, note: each.note })),
    findings: audit.findings.map((each) => ({
        id: each.id,
        pageId: each.page,
        kind: each.kind,
        quote: each.quote,
        why: each.why,
        fix: each.fix,
        rank: each.rank ?? null,
        status: each.status ?? "open",
    })),
    cases: (audit.cases ?? []).map((each) => ({
        id: each.id,
        kind: each.kind,
        title: each.title,
        now: {
            situation: each.now.situation ?? "",
            question: each.now.question ?? "",
            conditions: each.now.conditions ?? [],
            hints: each.now.hints ?? [],
        },
        expected: (each.expected ?? []).map((change) => ({ file: change.file, diff: change.diff, what: change.what })),
        thinking: {
            learns: each.thinking.learns,
            shift: each.thinking.shift,
            interview: each.thinking.interview,
            impact: each.thinking.impact,
            mechanical: each.thinking.mechanical,
            mechanicalWhy: each.thinking.mechanicalWhy ?? "",
        },
        guess: each.guess ?? "",
        verdict: each.verdict,
        note: each.note,
    })),
})

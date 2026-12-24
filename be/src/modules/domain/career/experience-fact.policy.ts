import type { ExperienceChangedPayload, OptionalExperienceChangedPublicLine } from "@modules/events/career"
import type { ItemRow } from "./persistence/career.rows"
import { isCvLineType, publicEvidenceOf, publicSubjectOf } from "./public-cv-line.policy"

/** What an item announces to the other services, or null while nobody has signed it. */
export type OptionalExperienceFact = ExperienceChangedPayload | null

/**
 * The line of an item a public CV may show: only a verified item, only while its learner shows it, and only a type that is a CV line.
 * Anything else is null, so the text of a hidden or revoked item never leaves the career database.
 */
export const publicLineOf = (item: ItemRow): OptionalExperienceChangedPublicLine => {
    const line = item.line ?? item.draft_line
    if (item.state !== "verified" || !item.shown_publicly || !isCvLineType(item.item_type)) return null
    if (line === null || item.signer_role === null) return null
    return {
        line: { vi: line.vi, en: line.en },
        part: item.part,
        verificationCode: item.verification_code,
        signedAt: (item.signed_at ?? item.updated_at).toISOString(),
        signerRole: item.signer_role,
        subject: {
            vi: publicSubjectOf(item.item_type, item.slot_values, "vi"),
            en: publicSubjectOf(item.item_type, item.slot_values, "en"),
        },
        evidence: publicEvidenceOf(item.evidence, item.slot_values, "vi").map(({ kind, count }) => ({ kind, count })),
    }
}

/** The fact of a signed item at its revision; an item that was never signed is nobody else's business and answers null. */
export const experienceFactOf = (item: ItemRow): OptionalExperienceFact =>
    item.state === "verified" || item.state === "revoked"
        ? {
              itemId: item.item_id,
              learnerId: item.learner_id,
              revision: item.revision,
              state: item.state,
              publicLine: publicLineOf(item),
          }
        : null

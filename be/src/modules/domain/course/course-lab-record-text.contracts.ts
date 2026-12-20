/** Normalized bilingual text (Vietnamese required, English optional). */
export interface FlexTextValue {
    /** Vietnamese text, always present and the base language of the lesson. */
    readonly vi: string
    /** English text, or undefined when the lesson has no English version yet. */
    readonly en?: string | undefined
}

/** Required bilingual text. */
export interface LabLocalizedText {
    /** Vietnamese text, required for every lab label. */
    readonly vi: string
    /** English text, required alongside the Vietnamese text. */
    readonly en: string
    readonly [key: string]: unknown
}

/** Role text with optional English. */
export interface LabRoleText {
    /** Vietnamese role description shown to the learner. */
    readonly vi: string
    /** Optional English role description; undefined when it is not translated. */
    readonly en?: string | undefined
    readonly [key: string]: unknown
}

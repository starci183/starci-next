import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** One piece of attested CI evidence for a proved build. */
export interface HarnessExperienceEvidence {
    /** Evidence kind. */
    readonly kind: string
    /** Reference identifier (CI run id). */
    readonly ref: string
    /** Proof form. */
    readonly proofForm: "signed-ci"
    /** ISO timestamp of the run. */
    readonly at: string
}

/** One grading criterion for a proved build. */
export interface HarnessExperienceCriterion {
    /** Stage title. */
    readonly criterion: string
    /** Attainment level. */
    readonly level: number
    /** Evidence summary quote. */
    readonly evidenceQuote: string
}

/** Grading summary for a proved build. */
export interface HarnessExperienceGrade {
    /** Result state. */
    readonly result: "pass"
    /** Criteria satisfied. */
    readonly criteria: ReadonlyArray<HarnessExperienceCriterion>
}

/** Localized slot values for a proved build experience item. */
export interface HarnessExperienceSlots {
    /** Vietnamese slot values. */
    readonly vi: Readonly<Record<string, string>>
    /** English slot values. */
    readonly en: Readonly<Record<string, string>>
}

/** Parameters emitted to the experience producer when a build is proved. */
export interface HarnessExperienceParams {
    /** Learner id. */
    readonly learnerId: string
    /** Catalog item type. */
    readonly itemType: string
    /** Subject build id. */
    readonly subject: string
    /** Project id (always null for standalone harness builds). */
    readonly projectId: string | null
    /** Signed CI evidence items. */
    readonly evidence: ReadonlyArray<HarnessExperienceEvidence>
    /** Localized slot values. */
    readonly slotValues: HarnessExperienceSlots
    /** Grade payload. */
    readonly grade: HarnessExperienceGrade
}

/** Port for producing an experience item when a harness build is proved. */
export interface HarnessExperienceProducer {
    /** Produces or updates the experience item for a proved build. */
    produce(params: HarnessExperienceParams): Promise<unknown>
}

/** Token of the harness experience producer port. */
export const HARNESS_EXPERIENCE_PRODUCER: unique symbol = Symbol("domain.harness.experience-producer")

/** Injects the harness experience producer port. Parameter type: HarnessExperienceProducer. */
export const InjectHarnessExperienceProducer = (): TypedParameterDecorator<HarnessExperienceProducer> =>
    injector<HarnessExperienceProducer>(HARNESS_EXPERIENCE_PRODUCER)

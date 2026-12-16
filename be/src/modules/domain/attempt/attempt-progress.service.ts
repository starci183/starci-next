import { Injectable, Optional } from "@nestjs/common"
import { LessonError, LessonErrorCode, LessonReadService, type LessonLocale, type LessonView } from "@modules/domain/lesson"
import { eachInOrder } from "@modules/platform/primitives"
import type { GuestChoiceAnswer, LessonProgressView } from "./attempt.contracts"
import { AttemptGuestService } from "./attempt-guest.service"
import { AttemptMarkService } from "./attempt-mark.service"
import { AttemptReadService } from "./attempt-read.service"
import { InjectAttemptRelayRuns, type AttemptRelayRuns } from "./attempt-relay.port"

/** One article section a guest read before signing in. */
export interface GuestSectionReadInput {
    /** The lesson id. */
    readonly lessonId: string
    /** The section id. */
    readonly sectionId: string
}

/** What merging guest answers and read sections produced. */
export interface GuestProgressClaimResult {
    /** The answers stored. */
    readonly answersClaimed: number
    /** The answers left out. */
    readonly answersSkipped: number
    /** The sections marked as read. */
    readonly sectionsClaimed: number
    /** The sections left out (locked, unknown or already read). */
    readonly sectionsSkipped: number
}

/** Lesson progress combined with the article sections marked as read. */
export interface LessonProgressWithReadsView extends LessonProgressView {
    /** The ids of the sections marked as read, oldest first. */
    readonly readSectionIds: ReadonlyArray<string>
}

/** A revealed scenario hint. */
export interface LessonHintRevealedView {
    /** The scenario id. */
    readonly scenarioId: string
    /** The hint text. */
    readonly hint: string
}

const withHeldHints = (view: LessonView, unlocked: ReadonlySet<string>): LessonView => {
    const essential = view.essential
    if (essential === null) return view
    return {
        ...view,
        essential: {
            ...essential,
            scenarios: essential.scenarios.map((scenario) =>
                scenario.hint === null || unlocked.has(scenario.id)
                    ? scenario
                    : { ...scenario, hint: null, isHintLocked: true },
            ),
        },
    }
}

@Injectable()
/**
 * Coordinates learner lesson-progress reads and writes that span attempt marks, guest progress, and lesson visibility.
 */
export class AttemptProgressService {
    constructor(
        private readonly guests: AttemptGuestService,
        private readonly attempts: AttemptReadService,
        private readonly marks: AttemptMarkService,
        private readonly lessons: LessonReadService,
        @Optional() @InjectAttemptRelayRuns() private readonly runs?: AttemptRelayRuns,
    ) {}

    /** Reads the public projection of one lesson, withholding scenario hints the viewer has not yet unlocked. */
    async readLessonWithHints(id: string, locale: LessonLocale, learnerId?: string): Promise<LessonView> {
        if (learnerId === undefined) {
            const guestView = await this.lessons.read({ id, locale, isPremium: false })
            return withHeldHints(guestView, new Set())
        }
        const view = await this.lessons.find({ id, locale, learnerId })
        const scenarios = view.essential?.scenarios ?? []
        if (!scenarios.some((scenario) => scenario.hint !== null)) return view
        const [runs, uses] = await Promise.all([
            this.runs === undefined ? Promise.resolve([]) : this.runs.runs(learnerId, view.id),
            this.marks.hintUses(learnerId, [view.id]),
        ])
        const unlocked = new Set(uses.get(view.id) ?? [])
        for (const run of runs) if (run.slot !== "challenge" && run.status === "failed") unlocked.add(run.scenarioId)
        return withHeldHints(view, unlocked)
    }

    /** Merges guest answers and readable read-section marks into the signed-in learner's account. */
    async claimGuestProgress(
        learnerId: string,
        answers: ReadonlyArray<GuestChoiceAnswer>,
        sections: ReadonlyArray<GuestSectionReadInput>,
    ): Promise<GuestProgressClaimResult> {
        const merged = await this.guests.claim(learnerId, answers)
        const open = new Map<string, ReadonlySet<string>>()
        let sectionsClaimed = 0
        await eachInOrder(sections, async (read) => {
            if (!open.has(read.lessonId)) {
                open.set(read.lessonId, await this.readableSections(learnerId, read.lessonId))
            }
            if (open.get(read.lessonId)?.has(read.sectionId) !== true) return
            await this.marks.markSectionRead(learnerId, read.lessonId, read.sectionId)
            sectionsClaimed += 1
        })
        return {
            answersClaimed: merged.claimed,
            answersSkipped: merged.skipped,
            sectionsClaimed,
            sectionsSkipped: sections.length - sectionsClaimed,
        }
    }

    /** Reads lesson progress together with the sections the learner marked as read. */
    async progressWithReads(
        learnerId: string,
        lessonId: string,
        locale: LessonLocale,
    ): Promise<LessonProgressWithReadsView> {
        const [progress, readSectionIds] = await Promise.all([
            this.attempts.progress({ learnerId, lessonId, locale }),
            this.marks.readSectionIds(learnerId, lessonId),
        ])
        return { ...progress, readSectionIds }
    }

    /** Marks a readable lesson section as read and returns the updated read section ids. */
    async markSectionReadForLearner(
        learnerId: string,
        lessonId: string,
        sectionId: string,
    ): Promise<ReadonlyArray<string>> {
        const view = await this.lessons.find({ id: lessonId, locale: "vi", learnerId })
        const section = view.sections.find((each) => each.id === sectionId)
        if (section === undefined) throw new LessonError({ code: LessonErrorCode.NotFound })
        if (section.locked) throw new LessonError({ code: LessonErrorCode.PremiumRequired })
        await this.marks.markSectionRead(learnerId, lessonId, sectionId)
        return this.marks.readSectionIds(learnerId, lessonId)
    }

    /** Reveals a scenario hint when scenarios are unlocked for the learner and records the hint use. */
    async revealHintForLearner(
        learnerId: string,
        lessonId: string,
        scenarioId: string,
        locale: LessonLocale,
    ): Promise<LessonHintRevealedView> {
        const view = await this.lessons.find({ id: lessonId, locale, learnerId })
        if (view.essential?.lockedParts.includes("3-scenarios") === true) {
            throw new LessonError({ code: LessonErrorCode.PremiumRequired })
        }
        const hint = view.essential?.scenarios.find((scenario) => scenario.id === scenarioId)?.hint ?? null
        if (hint === null) throw new LessonError({ code: LessonErrorCode.NotFound })
        await this.marks.useHint(learnerId, lessonId, scenarioId)
        return { scenarioId, hint }
    }

    private async readableSections(learnerId: string, lessonId: string): Promise<ReadonlySet<string>> {
        try {
            const view = await this.lessons.find({ id: lessonId, locale: "vi", learnerId })
            return new Set(view.sections.filter((section) => !section.locked).map((section) => section.id))
        } catch (error) {
            if (error instanceof LessonError) return new Set()
            throw error
        }
    }
}

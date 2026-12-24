import { Injectable } from "@nestjs/common"
import { InjectClock, type Clock } from "@modules/platform/clock"
import type { ProduceExperienceParams, RecordedExperience } from "./career.contracts"
import { CareerError, CareerErrorCode } from "./errors/career.error"
import { essentialsExperienceOf, type AttachedProject } from "./essentials-evidence.policy"
import {
    InjectEssentialsAttempts,
    InjectEssentialsLessons,
    type EssentialsAttemptSource,
    type EssentialsLessonSource,
} from "./essentials-sources.port"
import { InjectExperienceProducer, type ExperienceProducer } from "./experience-producer.port"

/** A lesson a learner attaches to a project, as the projects shard reports it. */
export interface RecordLessonExperienceParams {
    /** The learner. */
    readonly learnerId: string
    /** The lesson. */
    readonly lessonId: string
    /** The project it is attached to, or null when it is attached to none. */
    readonly project: AttachedProject | null
}

/** A lesson asked about for a learner. */
export interface LessonReadyParams {
    /** The learner. */
    readonly learnerId: string
    /** The lesson. */
    readonly lessonId: string
}

/** A lesson attached to a non-null project, ready for previewing or recording. */
export interface AttachedLessonExperienceParams {
    /** The learner. */
    readonly learnerId: string
    /** The lesson. */
    readonly lessonId: string
    /** The project it is attached to. */
    readonly project: AttachedProject
}

@Injectable()
/**
 * The Essentials producer: it reads the learner's proved outcomes of a lesson and the lesson in both
 * locales, and hands the experience engine the item only when the lesson is attached to a project. A lesson whose outcomes have not
 * reached the career database is refused CAREER_LESSON_UNAVAILABLE: an item is never graded against a lesson nobody could read.
 */
export class EssentialsExperienceService {
    constructor(
        @InjectClock() private readonly clock: Clock,
        @InjectExperienceProducer() private readonly producer: ExperienceProducer,
        @InjectEssentialsAttempts() private readonly attempts: EssentialsAttemptSource,
        @InjectEssentialsLessons() private readonly lessons: EssentialsLessonSource,
    ) {}

    /** Whether the lesson can be graded now: its outcomes have reached the career database. */
    async isReady(params: LessonReadyParams): Promise<boolean> {
        return (await this.lessons.find({ id: params.lessonId, learnerId: params.learnerId, locale: "vi" })) !== null
    }

    /** Creates or regrades the item of a lesson attached to a project; answers null, creating nothing, without a project. */
    async record(params: RecordLessonExperienceParams): Promise<RecordedExperience> {
        if (params.project === null) return null
        return this.producer.produce(await this.paramsOf({ ...params, project: params.project }))
    }

    /** What the item of a lesson attached to a project would be made from, without creating it: the CV-line preview reads this. */
    preview(params: AttachedLessonExperienceParams): Promise<ProduceExperienceParams> {
        return this.paramsOf(params)
    }

    private async paramsOf(params: AttachedLessonExperienceParams): Promise<ProduceExperienceParams> {
        const lookup = { id: params.lessonId, learnerId: params.learnerId }
        const [lessonVi, lessonEn, progress] = await Promise.all([
            this.lessons.find({ ...lookup, locale: "vi" }),
            this.lessons.find({ ...lookup, locale: "en" }),
            this.attempts.getProgress({ learnerId: params.learnerId, lessonId: params.lessonId }),
        ])
        if (lessonVi === null || lessonEn === null) throw new CareerError({ code: CareerErrorCode.LessonUnavailable })
        return essentialsExperienceOf({
            learnerId: params.learnerId,
            lessonVi,
            lessonEn,
            progress,
            project: params.project,
            at: this.clock.now().toISOString(),
        })
    }
}

import { Injectable, Optional } from "@nestjs/common"
import { InjectClock, type Clock } from "@modules/platform/clock"
import type { ProduceExperienceParams, RecordedExperience } from "./career.contracts"
import {
    essentialsExperienceOf,
    type AttachedProject,
    type EssentialsLessonView,
    type EssentialsProgressView,
} from "./essentials-evidence.policy"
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

/** A lesson attached to a non-null project, ready for previewing or recording. */
export interface AttachedLessonExperienceParams {
    /** The learner. */
    readonly learnerId: string
    /** The lesson. */
    readonly lessonId: string
    /** The project it is attached to. */
    readonly project: AttachedProject
}

const emptyLesson = (id: string): EssentialsLessonView => ({
    id,
    title: id,
    implementation: "agnostic",
    learningOutcomes: [],
})

const EMPTY_PROGRESS: EssentialsProgressView = { outcomes: [] }

@Injectable()
/**
 * The Essentials producer: it reads the learner's proved outcomes of a lesson and the lesson in both
 * locales, and hands the experience engine the item only when the lesson is attached to a project.
 */
export class EssentialsExperienceService {
    constructor(
        @InjectClock() private readonly clock: Clock,
        @InjectExperienceProducer() private readonly producer: ExperienceProducer,
        @Optional() @InjectEssentialsAttempts() private readonly attempts?: EssentialsAttemptSource,
        @Optional() @InjectEssentialsLessons() private readonly lessons?: EssentialsLessonSource,
    ) {}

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
            this.lessons === undefined
                ? Promise.resolve(emptyLesson(params.lessonId))
                : this.lessons.find({ ...lookup, locale: "vi" }),
            this.lessons === undefined
                ? Promise.resolve(emptyLesson(params.lessonId))
                : this.lessons.find({ ...lookup, locale: "en" }),
            this.attempts === undefined
                ? Promise.resolve(EMPTY_PROGRESS)
                : this.attempts.progress({ learnerId: params.learnerId, lessonId: params.lessonId }),
        ])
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

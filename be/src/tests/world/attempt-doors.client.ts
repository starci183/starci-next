import type { EntityManager } from "typeorm"
import { WRITTEN_ANSWER } from "../fixtures/builders/attempt.builder"
import { persistDemoLesson } from "../fixtures/builders/lesson.builder"
import { persistPremium } from "../fixtures/builders/commerce-ledger.builder"
import type { Learner } from "../fixtures/builders/learner.builder"
import { identityDoors, subjectOfBearer, type DoorsWorld, type IdentityDoors } from "./identity-doors.client"
import { ALLOWED_ORIGIN } from "./test-apps.options"

/** The extensions a refusal carries. */
export interface ErrorExtensionsBody {
    readonly code: string
    readonly kind: string
}

/** One GraphQL error. */
export interface GraphqlErrorBody {
    readonly extensions: ErrorExtensionsBody
}

/** A GraphQL answer. */
export interface GraphqlBody<T> {
    readonly data?: T | null
    readonly errors?: ReadonlyArray<GraphqlErrorBody>
}

/** One option of a graded choice as the door answers it. */
export interface OptionResultBody {
    readonly optionId: string
    readonly isCorrect: boolean
    readonly selected: boolean
    readonly explanation: string
}

/** One criterion of a graded written answer as the door answers it. */
export interface CriterionBody {
    readonly criterionId: string
}

/** The result of an attempt as the door answers it. */
export interface AttemptResultBody {
    readonly correct: boolean | null
    readonly options: ReadonlyArray<OptionResultBody>
    readonly criteria: ReadonlyArray<CriterionBody>
}

/** An attempt as the door answers it. */
export interface AttemptBody {
    readonly attemptId: string
    readonly status: string
    readonly kind: string
    readonly phase: string
    readonly failureCode: string | null
    readonly result: AttemptResultBody | null
}

/** The answer of the submit door. */
export interface SubmitBody {
    readonly submitLessonAttempt: AttemptBody
}

/** The answer of the attempt door. */
export interface AttemptReadBody {
    readonly lessonAttempt: AttemptBody
}

/** The outcome levels as the progress door answers them. */
export interface ProgressOutcomeBody {
    readonly id: string
    readonly understood: number
    readonly proved: number
    readonly state: string
}

/** The attempt counts as the progress door answers them. */
export interface ProgressAttemptsBody {
    readonly total: number
    readonly graded: number
    readonly failed: number
}

/** The newest attempt of an activity as the progress door answers it. */
export interface ProgressActivityBody {
    readonly activityId: string
    readonly latestStatus: string
}

/** The progress of a learner in a lesson as the door answers it. */
export interface LessonProgressBody {
    readonly version: string | null
    readonly phase: string
    readonly outcomes: ReadonlyArray<ProgressOutcomeBody>
    readonly attempts: ProgressAttemptsBody
    readonly activities: ReadonlyArray<ProgressActivityBody>
}

/** The answer of the progress door. */
export interface ProgressBody {
    readonly lessonProgress: LessonProgressBody
}

const ATTEMPT_FIELDS = `attemptId status kind phase failureCode
  result { correct options { optionId isCorrect selected explanation } criteria { criterionId } }`

/** The submit mutation. */
export const SUBMIT: string = `mutation Submit($input: SubmitLessonAttemptInput!) {
  submitLessonAttempt(input: $input) { ${ATTEMPT_FIELDS} }
}`

/** The attempt query. */
export const ATTEMPT: string = `query Attempt($input: LessonAttemptInput!) {
  lessonAttempt(input: $input) { ${ATTEMPT_FIELDS} }
}`

/** The progress query. */
export const PROGRESS: string = `query Progress($input: LessonProgressInput!) {
  lessonProgress(input: $input) {
    version phase
    outcomes { id understood proved state }
    attempts { total graded failed }
    activities { activityId latestStatus }
  }
}`

/** The answer of a choice as the door reads it. */
export interface ChoiceAnswerInput {
    readonly optionId: string
}

/** The input of a submit to the choice of the demo lesson. */
export interface ChoiceSubmitInput {
    readonly lessonId: string
    readonly version: string
    readonly activityId: string
    readonly revision: number
    readonly answer: ChoiceAnswerInput
}

/** The answer of a written activity as the door reads it. */
export interface WrittenAnswerInput {
    readonly text: string
}

/** The input of a submit of a written answer. */
export interface WrittenSubmitInput {
    readonly lessonId: string
    readonly version: string
    readonly activityId: string
    readonly revision: number
    readonly locale: string
    readonly answer: WrittenAnswerInput
}

/** The input of a submit to the choice of the demo lesson. */
export const choiceInput = (optionId: string, revision = 1): ChoiceSubmitInput => ({
    lessonId: "demo-lesson",
    version: "v1",
    activityId: "demo--predict",
    revision,
    answer: { optionId },
})

/** The input of a submit of a written answer to an activity of the demo lesson. */
export const writtenInput = (activityId: string): WrittenSubmitInput => ({
    lessonId: "demo-lesson",
    version: "v1",
    activityId,
    revision: 1,
    locale: "en",
    answer: { text: WRITTEN_ANSWER },
})

/** A learner signed in over the doors. */
export interface SignedIn {
    readonly bearer: string
    readonly subject: string
}

/** What a spec of the attempt doors drives: the real learning-api and identity-api apps behind the real session guard. */
export interface AttemptDoors {
    /** Sends one GraphQL operation with the session bearer, when there is one. */
    ask<T>(query: string, variables: object, bearer?: string): Promise<GraphqlBody<T>>
    /** Signs a new learner in, with Premium when asked. */
    signIn(learner: Learner, premium: boolean): Promise<SignedIn>
    /** Clears the rate windows and the mailbox, then stores the demo lesson. */
    reset(): Promise<void>
    /** The primary database. */
    db(): EntityManager | undefined
}

/** Drives the attempt doors of a booted learning-api app (with sign-in through identity-api). */
export const attemptDoors = (world: DoorsWorld): AttemptDoors => {
    const doors = (): IdentityDoors => identityDoors(world)
    const learningApi = () => world.apps["learning-api"]?.api
    return {
        ask: async <T>(query: string, variables: object, bearer?: string) => {
            const headers = bearer === undefined ? {} : { authorization: bearer }
            const api = learningApi()
            if (api !== undefined) {
                return (
                    await api.post<GraphqlBody<T>>(
                        "/graphql",
                        { query, variables },
                        { headers: { origin: ALLOWED_ORIGIN, ...headers } },
                    )
                ).body
            }
            return (await doors().post<GraphqlBody<T>>("/graphql", { query, variables }, headers)).body
        },
        signIn: async (learner, premium) => {
            const bearer = await doors().signIn(learner)
            const subject = subjectOfBearer(bearer)
            if (premium) await persistPremium(world.db.primary, subject)
            return { bearer, subject }
        },
        reset: async () => {
            await doors().reset()
            await persistDemoLesson(world.db.primary)
        },
        db: () => world.db.primary,
    }
}

import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"
import { eachInOrder } from "@modules/platform/primitives"
import { persistPracticeProblems, type StoredProblem } from "../fixtures/builders/practice.builder"
import type { Learner } from "../fixtures/builders/learner.builder"
import { identityDoors, subjectOfBearer, type DoorsWorld, type IdentityDoors } from "./identity-doors.client"
import { persistPremium } from "../fixtures/builders/commerce-ledger.builder"
import { ALLOWED_ORIGIN } from "./test-apps.options"

/** The stable code and platform kind of an error. */
export interface PracticeErrorExtensions {
    readonly code: string
    readonly kind: string
}

/** One GraphQL error as a spec reads it. */
export interface PracticeErrorBody {
    readonly message?: string
    readonly extensions: PracticeErrorExtensions
}

/** A GraphQL answer. */
export interface PracticeGraphqlBody<T> {
    readonly data?: T | null
    readonly errors?: ReadonlyArray<PracticeErrorBody>
}

/** One test example of a judged submission. */
export interface PracticeTestExampleBody {
    readonly input: string
    readonly expected: string
    readonly actual: string
}

/** One test of a judged submission as the door answers it. */
export interface PracticeTestBody {
    readonly index: number
    readonly passed: boolean
    readonly status: string
    readonly example: PracticeTestExampleBody | null
}

/** A submission as the door answers it. */
export interface PracticeSubmissionBody {
    readonly id: string
    readonly kind: string
    readonly verdict: string
    readonly compileOutput: string | null
    readonly failureCode: string | null
    readonly passedCount: number
    readonly totalCount: number
    readonly tests: ReadonlyArray<PracticeTestBody>
}

/** The pattern row of the pattern list. */
export interface PracticePatternBody {
    readonly patternId: string
    readonly problemCount: number
    readonly acceptedCount: number
    readonly intro: string
}

/** The problem row of a pattern. */
export interface PracticeProblemRowBody {
    readonly slug: string
    readonly status: string
    readonly solutionRevealed: boolean
    readonly solutionViewedBeforeAccepted: boolean
}

/** One hint as the door answers it. */
export interface PracticeHintBody {
    readonly step: number
    readonly title: string
    readonly markdown: string
}

/** One starter code entry of a problem. */
export interface PracticeStarterCodeBody {
    readonly language: string
    readonly content: string
}

/** One example entry of a problem. */
export interface PracticeExampleBody {
    readonly input: string
    readonly output: string
}

/** The problem as the door answers it. */
export interface PracticeProblemBody {
    readonly slug: string
    readonly hintsTotal: number
    readonly hintsRevealed: ReadonlyArray<PracticeHintBody>
    readonly starterCodes: ReadonlyArray<PracticeStarterCodeBody>
    readonly examples: ReadonlyArray<PracticeExampleBody>
}

const SUBMISSION_FIELDS = `id kind verdict compileOutput failureCode passedCount totalCount
  tests { index passed status example { input expected actual } }`

/** The pattern list query. */
export const PATTERNS: string = `query Patterns($input: PracticePatternsInput!) {
  practicePatterns(input: $input) { patternId problemCount acceptedCount intro }
}`

/** The problem list query of a pattern. */
export const PROBLEMS: string = `query Problems($input: PracticeProblemsInput!) {
  practiceProblems(input: $input) { slug status solutionRevealed solutionViewedBeforeAccepted }
}`

/** The problem query. */
export const PROBLEM: string = `query Problem($input: PracticeProblemInput!) {
  practiceProblem(input: $input) {
    slug hintsTotal hintsRevealed { step title markdown }
    starterCodes { language content } examples { input output }
  }
}`

/** The readiness query. */
export const READINESS: string = `query Readiness($input: PracticeReadinessInput!) {
  practiceReadiness(input: $input) { patternId problemCount acceptedCount }
}`

/** The run mutation. */
export const RUN: string = `mutation Run($input: PracticeSolveInput!) { runPractice(input: $input) { ${SUBMISSION_FIELDS} } }`

/** The submit mutation. */
export const SUBMIT: string = `mutation Submit($input: PracticeSolveInput!) { submitPractice(input: $input) { ${SUBMISSION_FIELDS} } }`

/** The submission query. */
export const SUBMISSION: string = `query Submission($input: PracticeSubmissionInput!) {
  practiceSubmission(input: $input) { ${SUBMISSION_FIELDS} }
}`

/** The hint mutation. */
export const HINT: string = `mutation Hint($input: RevealPracticeHintInput!) {
  revealPracticeHint(input: $input) { step title markdown }
}`

/** The variables of a run or submit. */
export const solveInput = (slug: string, source: string, language = "PYTHON"): object => ({
    input: { slug, language, source },
})

const CLEAR = [
    sql`DELETE FROM practice_hint_reveals`,
    sql`DELETE FROM practice_submissions`,
    sql`DELETE FROM practice_problem_versions`,
]

const STORED_STREAK = sql`SELECT action_id, shard, kind FROM streak_actions WHERE learner_id = $1::uuid`

/** One streak action as stored. */
export interface StoredStreakRow {
    readonly action_id: string
    readonly shard: string
    readonly kind: string
}

/** A learner signed in over the doors. */
export interface PracticeSignedIn {
    readonly bearer: string
    readonly subject: string
}

/** What a spec of the practice doors drives: the real learning-api and identity-api apps behind the real session guard and the Judge0 fake. */
export interface PracticeDoors {
    /** Sends one GraphQL operation with the session bearer, when there is one. */
    ask<T>(query: string, variables: object, bearer?: string): Promise<PracticeGraphqlBody<T>>
    /** Signs a new learner in, with Premium when asked. */
    signIn(learner: Learner, premium: boolean): Promise<PracticeSignedIn>
    /** Clears the rate windows, the mailbox, the judge fake and every practice row, then stores the problems. */
    reset(problems: ReadonlyArray<StoredProblem>): Promise<void>
    /** The streak actions the learner has, as stored. */
    streakActions(learnerId: string): Promise<ReadonlyArray<StoredStreakRow>>
    /** The primary database. */
    db(): EntityManager | undefined
}

/** The Judge0 fake handle needed to reset scripted verdicts. */
export interface PracticeJudgeFake {
    reset(): Promise<void>
}

/** The fake handles of the practice doors world. */
export interface PracticeWorldFakes {
    readonly judge0?: PracticeJudgeFake | undefined
}

/** The part of a booted world the practice doors need beyond the identity doors: the judge fake to forget its script. */
export interface PracticeDoorsWorld extends DoorsWorld {
    /** The fakes of the world. */
    readonly fake: PracticeWorldFakes
}

/** Drives the practice doors of a booted learning-api app (with sign-in through identity-api). */
export const practiceDoors = (world: PracticeDoorsWorld): PracticeDoors => {
    const doors = (): IdentityDoors => identityDoors(world)
    const learningApi = () => world.apps["learning-api"]?.api
    return {
        ask: async <T>(query: string, variables: object, bearer?: string) => {
            const headers = bearer === undefined ? {} : { authorization: bearer }
            const api = learningApi()
            if (api !== undefined) {
                return (
                    await api.post<PracticeGraphqlBody<T>>(
                        "/graphql",
                        { query, variables },
                        { headers: { origin: ALLOWED_ORIGIN, ...headers } },
                    )
                ).body
            }
            return (await doors().post<PracticeGraphqlBody<T>>("/graphql", { query, variables }, headers)).body
        },
        signIn: async (learner, premium) => {
            const bearer = await doors().signIn(learner)
            const subject = subjectOfBearer(bearer)
            if (premium) await persistPremium(world.db.primary, subject)
            return { bearer, subject }
        },
        reset: async (problems) => {
            await doors().reset()
            await world.fake.judge0?.reset()
            await eachInOrder(CLEAR, async (statement) => {
                await world.db.primary?.query(statement)
            })
            await persistPracticeProblems(world.db.primary, problems)
        },
        streakActions: async (learnerId) =>
            (await world.db.primary?.query<Array<StoredStreakRow>>(STORED_STREAK, [learnerId])) ?? [],
        db: () => world.db.primary,
    }
}

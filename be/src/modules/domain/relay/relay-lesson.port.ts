import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { RelayEssentialPart } from "./relay-entitlement.port"

/** Token of the lesson content port consumed by the relay feed service. */
export const RELAY_LESSON_CONTENT: unique symbol = Symbol("domain.relay.lesson-content")

/** Token of the lesson source archive port consumed by the relay feed service. */
export const RELAY_LESSON_SOURCES: unique symbol = Symbol("domain.relay.lesson-sources")

/** Prefix of bug-pack check ids in relayed lesson events. */
export const RELAY_LESSON_BUG_CHECK_PREFIX = "bug:"

/** Ordered challenge tiers of an essentials lesson. */
export const RELAY_CHALLENGE_LEVELS: ReadonlyArray<RelayChallengeLevel> = ["easy", "medium", "hard", "insane"]

/** Task id under which a lesson's relayed events are stored. */
export const relayLessonTaskId = (lessonId: string): string => `lesson:${lessonId}`

/** Check id under which a bug-pack test result is stored. */
export const relayLessonBugCheckId = (testId: string): string => `${RELAY_LESSON_BUG_CHECK_PREFIX}${testId}`

/** Activity id for a challenge essence question. */
export const relayChallengeActivityId = (challengeId: string, questionId: string): string =>
    `challenge.${challengeId}.${questionId}`

/** Challenge tier of an essentials lesson. */
export type RelayChallengeLevel = "easy" | "medium" | "hard" | "insane"

/** Packed lesson source or bug archive. */
export interface RelayLessonSourcePack {
    readonly lessonId: string
    readonly commit: string
    readonly sha256: string
    readonly content: Buffer
}

/** Nullable lesson source archive. */
export type MaybeRelayLessonSourcePack = RelayLessonSourcePack | null

/** Shared execution metadata of a runnable scenario, hidden scenario or bug test. */
export interface RelayLessonRunSpec {
    readonly id: string
    readonly title: string
    readonly command: string
    readonly brief?: string | undefined
    readonly concepts?: ReadonlyArray<string> | undefined
    readonly cwd?: string | undefined
    readonly report?: string | undefined
    readonly timeoutMs?: number | undefined
}

/** A guard declared on a lesson scenario. */
export interface RelayLessonGuardSpec {
    readonly name: string
    readonly env: string
    readonly off?: string | undefined
}

/** A runnable scenario definition in an essentials lesson. */
export interface RelayLessonScenarioSpec extends RelayLessonRunSpec {
    readonly fault: string
    readonly expected?: string
    readonly invariant?: string
    readonly guards: ReadonlyArray<RelayLessonGuardSpec>
}

/** A hidden test file attached to a challenge hidden scenario. */
export interface RelayLessonHiddenFileSpec {
    readonly path: string
    readonly content?: string | undefined
}

/** A hidden scenario definition in a challenge tier. */
export interface RelayLessonHiddenScenarioSpec extends RelayLessonRunSpec {
    readonly expected?: string
    readonly invariant?: string
    readonly files?: ReadonlyArray<RelayLessonHiddenFileSpec> | undefined
}

/** A challenge rubric criterion. */
export interface RelayLessonRubricCriterion {
    readonly id: string
    readonly criterion: string
    readonly points: number
    readonly isCritical?: boolean | undefined
}

/** A challenge essence question reference. */
export interface RelayLessonChallengeQuestion {
    readonly id: string
}

/** A challenge tier definition in an essentials lesson. */
export interface RelayLessonChallengeSpec {
    readonly id: string
    readonly level: RelayChallengeLevel
    readonly title?: string
    readonly rubric: ReadonlyArray<RelayLessonRubricCriterion>
    readonly hidden?: ReadonlyArray<RelayLessonHiddenScenarioSpec> | undefined
    readonly questions?: ReadonlyArray<RelayLessonChallengeQuestion> | undefined
}

/** A bug-pack test definition in an essentials lesson. */
export interface RelayLessonBugTestSpec extends RelayLessonRunSpec {
    readonly isFinal: boolean
    readonly pass: string
    readonly fail: string
    readonly hints: ReadonlyArray<string>
}

/** Bug-pack metadata in an essentials lesson. */
export interface RelayLessonBugsSpec {
    readonly command?: string
    readonly tests: ReadonlyArray<RelayLessonBugTestSpec>
}

/** Source repository layout of an essentials lesson. */
export interface RelayLessonSourceSpec {
    readonly dir?: string | undefined
    readonly compose?: string | undefined
    readonly project?: string | undefined
}

/** An invariant entry of an essentials lesson. */
export interface RelayLessonInvariantSpec {
    readonly id: string
    readonly text: string
}

/** Essential lesson definition required by relay manifest and progress policies. */
export interface RelayLessonEssentialSpec {
    readonly source?: RelayLessonSourceSpec | null | undefined
    readonly opener: ReadonlyArray<unknown>
    readonly invariants: ReadonlyArray<RelayLessonInvariantSpec>
    readonly hiddenInvariants?: ReadonlyArray<RelayLessonInvariantSpec> | undefined
    readonly scenarios: ReadonlyArray<RelayLessonScenarioSpec>
    readonly challenges: ReadonlyArray<RelayLessonChallengeSpec>
    readonly bugs?: RelayLessonBugsSpec | null | undefined
}

/** Nullable essential lesson definition for progress calculations. */
export type MaybeRelayLessonEssential = RelayLessonEssentialSpec | null

/** Stored runnable lesson snapshot returned by `RelayLessonContentPort.runnable`. */
export interface RelayRunnableLesson {
    readonly version: string
    readonly essential: RelayLessonEssentialSpec
    readonly source: RelayLessonSourcePack | null
    readonly bugs: RelayLessonSourcePack | null
}

/** Nullable runnable lesson snapshot. */
export type MaybeRelayRunnableLesson = RelayRunnableLesson | null

/** Access check input for lesson content. */
export interface RelayLessonAccessRequest {
    readonly learnerId: string
    readonly phase: string
    readonly isPremium: boolean | undefined
    readonly part: RelayEssentialPart
}

/** Port for checking lesson access and loading runnable lesson definitions. */
export interface RelayLessonContentPort {
    requireAccess(request: RelayLessonAccessRequest): Promise<void>
    mayReadPart(learnerId: string, part: RelayEssentialPart): Promise<boolean>
    runnable(lessonId: string): Promise<MaybeRelayRunnableLesson>
}

/** Port for fetching lesson source and bug-pack archives. */
export interface RelayLessonSourcesPort {
    archive(lessonId: string): Promise<MaybeRelayLessonSourcePack>
    bugsArchive(lessonId: string): Promise<MaybeRelayLessonSourcePack>
}

/** Injects the optional lesson content port. */
export const InjectRelayLessonContent = (): TypedParameterDecorator<RelayLessonContentPort> =>
    injector<RelayLessonContentPort>(RELAY_LESSON_CONTENT)

/** Injects the optional lesson sources port. */
export const InjectRelayLessonSources = (): TypedParameterDecorator<RelayLessonSourcesPort> =>
    injector<RelayLessonSourcesPort>(RELAY_LESSON_SOURCES)

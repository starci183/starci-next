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
    /** Id of the lesson whose source or bug archive this pack holds. */
    readonly lessonId: string
    /** Git commit the archive was built from, so the exact source version can be traced. */
    readonly commit: string
    /** SHA-256 digest of content, published in the manifest so clients can verify the archive. */
    readonly sha256: string
    /** Packed archive bytes, streamed to clients as a gzip download. */
    readonly content: Buffer
}

/** Nullable lesson source archive. */
export type MaybeRelayLessonSourcePack = RelayLessonSourcePack | null

/** Shared execution metadata of a runnable scenario, hidden scenario or bug test. */
export interface RelayLessonRunSpec {
    /** Identifier of this scenario, hidden scenario or bug test, unique within its lesson. */
    readonly id: string
    /** Name shown to the learner for this run in the lesson manifest. */
    readonly title: string
    /** Shell command the relay runs to execute this check. */
    readonly command: string
    /** Optional briefing text shown before the run; the lesson-level brief is used when absent. */
    readonly brief?: string | undefined
    /** Optional concept labels this run exercises, copied into the run plan. */
    readonly concepts?: ReadonlyArray<string> | undefined
    /** Optional directory the command runs in; the lesson's dir is used when absent. */
    readonly cwd?: string | undefined
    /** Optional JUnit report path the run writes; reports/junit.xml under cwd when absent. */
    readonly report?: string | undefined
    /** Optional run time limit in milliseconds; a default timeout applies when absent. */
    readonly timeoutMs?: number | undefined
}

/** A guard declared on a lesson scenario. */
export interface RelayLessonGuardSpec {
    /** Label that identifies this guard in the lesson definition and manifest. */
    readonly name: string
    /** Environment variable the runner reads to decide whether this guard is active. */
    readonly env: string
    /** Value of env that turns the guard off; a default off value is used when absent. */
    readonly off?: string | undefined
}

/** A runnable scenario definition in an essentials lesson. */
export interface RelayLessonScenarioSpec extends RelayLessonRunSpec {
    /** Fault the scenario injects into the lab project so the learner can diagnose and fix it. */
    readonly fault: string
    /** Optional description of the outcome expected when the scenario passes. */
    readonly expected?: string
    /** Optional invariant id that this scenario verifies. */
    readonly invariant?: string
    /** Guards that gate this scenario, each checked against its env variable. */
    readonly guards: ReadonlyArray<RelayLessonGuardSpec>
}

/** A hidden test file attached to a challenge hidden scenario. */
export interface RelayLessonHiddenFileSpec {
    /** Path where the hidden file is placed in the lab project. */
    readonly path: string
    /** Optional text of the hidden file, omitted when the file is only referenced by path. */
    readonly content?: string | undefined
}

/** A hidden scenario definition in a challenge tier. */
export interface RelayLessonHiddenScenarioSpec extends RelayLessonRunSpec {
    /** Optional description of the outcome expected from this hidden scenario. */
    readonly expected?: string
    /** Optional invariant id that this hidden scenario verifies. */
    readonly invariant?: string
    /** Optional hidden files placed in the project before this scenario runs. */
    readonly files?: ReadonlyArray<RelayLessonHiddenFileSpec> | undefined
}

/** A challenge rubric criterion. */
export interface RelayLessonRubricCriterion {
    /** Identifier of the criterion, used to report a score for it. */
    readonly id: string
    /** Text of the rubric item an answer is graded against. */
    readonly criterion: string
    /** Score awarded when this criterion is met. */
    readonly points: number
    /** When true, failing this criterion blocks the challenge pass regardless of the total points. */
    readonly isCritical?: boolean | undefined
}

/** A challenge essence question reference. */
export interface RelayLessonChallengeQuestion {
    /** Id of the essence question, used as the last segment of the relayed activity id. */
    readonly id: string
}

/** A challenge tier definition in an essentials lesson. */
export interface RelayLessonChallengeSpec {
    /** Identifier of this challenge tier within its lesson. */
    readonly id: string
    /** Tier of this challenge, one of the ordered challenge levels. */
    readonly level: RelayChallengeLevel
    /** Optional display title of the challenge tier. */
    readonly title?: string
    /** Criteria the challenge is scored against. */
    readonly rubric: ReadonlyArray<RelayLessonRubricCriterion>
    /** Optional hidden scenarios that run only for this challenge tier. */
    readonly hidden?: ReadonlyArray<RelayLessonHiddenScenarioSpec> | undefined
    /** Optional essence questions attached to this challenge tier. */
    readonly questions?: ReadonlyArray<RelayLessonChallengeQuestion> | undefined
}

/** A bug-pack test definition in an essentials lesson. */
export interface RelayLessonBugTestSpec extends RelayLessonRunSpec {
    /** Marks the final bug test, which the manifest omits until the bug pack's final test is opened. */
    readonly isFinal: boolean
    /** Message shown to the learner when the bug test passes. */
    readonly pass: string
    /** Message shown to the learner when the bug test fails. */
    readonly fail: string
    /** Hints offered to the learner when this bug test fails. */
    readonly hints: ReadonlyArray<string>
}

/** Bug-pack metadata in an essentials lesson. */
export interface RelayLessonBugsSpec {
    /** Optional shell command that runs the whole bug pack. */
    readonly command?: string
    /** Bug-pack tests, each run as a separate check. */
    readonly tests: ReadonlyArray<RelayLessonBugTestSpec>
}

/** Source repository layout of an essentials lesson. */
export interface RelayLessonSourceSpec {
    /** Optional lesson source directory; the repository root is used when absent. */
    readonly dir?: string | undefined
    /** Optional compose file path; a .docker folder under dir is used when absent. */
    readonly compose?: string | undefined
    /** Optional compose project name; the lesson id is used when absent. */
    readonly project?: string | undefined
}

/** An invariant entry of an essentials lesson. */
export interface RelayLessonInvariantSpec {
    /** Identifier of the invariant, referenced by the scenarios that verify it. */
    readonly id: string
    /** Statement the invariant asserts about the lesson project. */
    readonly text: string
}

/** Essential lesson definition required by relay manifest and progress policies. */
export interface RelayLessonEssentialSpec {
    /** Optional repository layout of the lesson; null or absent means the defaults apply. */
    readonly source?: RelayLessonSourceSpec | null | undefined
    /** Opening entries of the lesson, passed through without interpretation. */
    readonly opener: ReadonlyArray<unknown>
    /** Visible invariants of the lesson, listed to learners. */
    readonly invariants: ReadonlyArray<RelayLessonInvariantSpec>
    /** Optional invariants that are checked but not shown to learners. */
    readonly hiddenInvariants?: ReadonlyArray<RelayLessonInvariantSpec> | undefined
    /** Runnable scenarios defined for the lesson. */
    readonly scenarios: ReadonlyArray<RelayLessonScenarioSpec>
    /** Challenge tiers of the lesson, one per challenge level. */
    readonly challenges: ReadonlyArray<RelayLessonChallengeSpec>
    /** Optional bug-pack metadata; null or absent means the lesson has no bug pack. */
    readonly bugs?: RelayLessonBugsSpec | null | undefined
}

/** Nullable essential lesson definition for progress calculations. */
export type MaybeRelayLessonEssential = RelayLessonEssentialSpec | null

/** Stored runnable lesson snapshot returned by `RelayLessonContentPort.runnable`. */
export interface RelayRunnableLesson {
    /** Version string of the stored snapshot, used as the commit reference for its source. */
    readonly version: string
    /** Essential lesson definition the snapshot was built from. */
    readonly essential: RelayLessonEssentialSpec
    /** Packed lesson source archive, or null when none is stored. */
    readonly source: RelayLessonSourcePack | null
    /** Packed bug-pack archive, or null when none is stored. */
    readonly bugs: RelayLessonSourcePack | null
}

/** Nullable runnable lesson snapshot. */
export type MaybeRelayRunnableLesson = RelayRunnableLesson | null

/** Access check input for lesson content. */
export interface RelayLessonAccessRequest {
    /** Learner whose access to the lesson content is being checked. */
    readonly learnerId: string
    /** Lesson phase the access check applies to, passed through to the access rules. */
    readonly phase: string
    /** Whether the learner holds a premium entitlement; undefined when the entitlement is unknown. */
    readonly isPremium: boolean | undefined
    /** Essential part of the lesson the access check applies to. */
    readonly part: RelayEssentialPart
}

/** Port for checking lesson access and loading runnable lesson definitions. */
export interface RelayLessonContentPort {
    /** Resolves when the learner may access the lesson, and rejects otherwise. */
    requireAccess(request: RelayLessonAccessRequest): Promise<void>
    /** Resolves to true when the learner may read the given essential part of the lesson. */
    mayReadPart(learnerId: string, part: RelayEssentialPart): Promise<boolean>
    /** Resolves to the runnable snapshot of the lesson, or null when none is stored. */
    runnable(lessonId: string): Promise<MaybeRelayRunnableLesson>
}

/** Port for fetching lesson source and bug-pack archives. */
export interface RelayLessonSourcesPort {
    /** Resolves to the packed source archive of the lesson, or null when none is stored. */
    archive(lessonId: string): Promise<MaybeRelayLessonSourcePack>
    /** Resolves to the packed bug-pack archive of the lesson, or null when none is stored. */
    bugsArchive(lessonId: string): Promise<MaybeRelayLessonSourcePack>
}

/** Injects the optional lesson content port. */
export const InjectRelayLessonContent = (): TypedParameterDecorator<RelayLessonContentPort> =>
    injector<RelayLessonContentPort>(RELAY_LESSON_CONTENT)

/** Injects the optional lesson sources port. */
export const InjectRelayLessonSources = (): TypedParameterDecorator<RelayLessonSourcesPort> =>
    injector<RelayLessonSourcesPort>(RELAY_LESSON_SOURCES)

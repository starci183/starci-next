/**
 * The relay protocol (platform): the messages the learner's relay and the core's relay door both speak, in one place so the two ends
 * cannot drift.
 */
export { HARNESS_SCHEMA } from "./harness.contracts"
export {
    CASE_INVARIANTS_MAX,
    CASE_KINDS,
    CASE_MESSAGE_MAX,
    CASE_STASH_BRANCH_PREFIX,
    CASE_STATUSES,
    CASE_VALUE_MAX,
    TRACE_EVENTS_MAX,
    TRACE_KINDS,
    TRACE_TEXT_MAX,
} from "./lab-case.contracts"
export type { CaseStatus } from "./lab-case.contracts"
export { CASE_RESULT_EVENT, CASE_TRACE_EVENT } from "./lab-case.schema"
export type {
    CaseEvent,
    CaseHintEvent,
    CaseResetEvent,
    CaseResultEvent,
    CaseTraceEvent,
    TraceEvent,
} from "./lab-case.schema"
export {
    CASE_EVENT_INPUT_TYPES,
    CASE_EVENT_MUTATIONS,
    caseEventInputOf,
    caseEventOfInput,
    caseTaskIdOf,
} from "./lab-case.policy"
export type { CaseEventMutation } from "./lab-case.policy"
export {
    LESSON_REFERENCES,
    isReferencePinned,
    pinnedReferenceOfLesson,
    referenceCommandOf,
    referenceLanguageOf,
    referenceNamed,
    referenceTarballRootOf,
    referenceTarballUrlOf,
    referenceTreeUrlOf,
} from "./lesson-reference.policy"
export type { LessonReferenceRepo } from "./lesson-reference.policy"

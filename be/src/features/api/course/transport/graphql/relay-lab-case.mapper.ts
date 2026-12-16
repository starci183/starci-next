import type { CredentialPrincipal } from "@modules/domain/identity"
import type { PublicExecuteParams } from "@modules/platform/cqrs"
import type { UploadCourseCaseRequest } from "../../application/upload-course-case.contracts"
import type {
    RelayLabCaseHintInput,
    RelayLabCaseResetInput,
    RelayLabCaseResultInput,
    RelayLabCaseTraceInput,
} from "./dto/relay-lab-case.input"

/**
 * The `case.result` upload as the relay protocol writes it: GraphQL's null for an absent optional field becomes an absent field, and
 * the two fields the protocol allows to be null (`learnerCommit`, `failed.invariant`) stay null.
 */
export const toCaseResultParams = (
    credential: CredentialPrincipal,
    input: RelayLabCaseResultInput,
): PublicExecuteParams<UploadCourseCaseRequest> => ({
    request: {
        learnerId: credential.workspaceId,
        mutation: "relayLabCaseResult",
        input: {
            eventId: input.eventId,
            taskId: input.taskId,
            lessonId: input.lessonId,
            caseId: input.caseId,
            kind: input.kind,
            status: input.status,
            ranAt: input.ranAt,
            durationMs: input.durationMs,
            learnerCommit: input.learnerCommit ?? null,
            chaos: input.chaos.map((each) => ({ key: each.key, value: each.value })),
            upTo: input.upTo.map((each) => ({ caseId: each.caseId, status: each.status })),
            ...(input.failed === null || input.failed === undefined
                ? {}
                : {
                      failed: {
                          invariant: input.failed.invariant ?? null,
                          ...(input.failed.invariants == null ? {} : { invariants: input.failed.invariants }),
                          message: input.failed.message,
                          ...(input.failed.expected == null ? {} : { expected: input.failed.expected }),
                          ...(input.failed.actual == null ? {} : { actual: input.failed.actual }),
                      },
                  }),
        },
    },
})

/** The `case.hint` upload as the relay protocol writes it. */
export const toCaseHintParams = (
    credential: CredentialPrincipal,
    input: RelayLabCaseHintInput,
): PublicExecuteParams<UploadCourseCaseRequest> => ({
    request: {
        learnerId: credential.workspaceId,
        mutation: "relayLabCaseHint",
        input: {
            eventId: input.eventId,
            taskId: input.taskId,
            lessonId: input.lessonId,
            caseId: input.caseId,
            level: input.level,
            at: input.at,
        },
    },
})

/** The `case.reset` upload as the relay protocol writes it. */
export const toCaseResetParams = (
    credential: CredentialPrincipal,
    input: RelayLabCaseResetInput,
): PublicExecuteParams<UploadCourseCaseRequest> => ({
    request: {
        learnerId: credential.workspaceId,
        mutation: "relayLabCaseReset",
        input: {
            eventId: input.eventId,
            taskId: input.taskId,
            lessonId: input.lessonId,
            caseId: input.caseId,
            stashedBranch: input.stashedBranch,
            at: input.at,
        },
    },
})

/** The `case.trace` upload as the relay protocol writes it: a GraphQL null of an optional field becomes an absent field, and `failed` is only ever true. */
export const toCaseTraceParams = (
    credential: CredentialPrincipal,
    input: RelayLabCaseTraceInput,
): PublicExecuteParams<UploadCourseCaseRequest> => ({
    request: {
        learnerId: credential.workspaceId,
        mutation: "relayLabCaseTrace",
        input: {
            eventId: input.eventId,
            taskId: input.taskId,
            lessonId: input.lessonId,
            caseId: input.caseId,
            ranAt: input.ranAt,
            events: input.events.map((each) => ({
                atMs: each.atMs,
                service: each.service,
                kind: each.kind,
                text: each.text,
                ...(each.amount == null ? {} : { amount: each.amount }),
                ...(each.status == null ? {} : { status: each.status }),
                ...(each.failed === true ? { failed: true } : {}),
            })),
        },
    },
})

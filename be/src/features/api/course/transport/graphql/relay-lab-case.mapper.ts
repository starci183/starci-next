import { toCaseResultInput, toCaseTraceInput } from "@modules/domain/course"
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
 * The `case.result` upload as the relay protocol writes it.
 */
export const toCaseResultParams = (
    credential: CredentialPrincipal,
    input: RelayLabCaseResultInput,
): PublicExecuteParams<UploadCourseCaseRequest> => ({
    request: {
        learnerId: credential.workspaceId,
        mutation: "relayLabCaseResult",
        input: toCaseResultInput(input),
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

/** The `case.trace` upload as the relay protocol writes it. */
export const toCaseTraceParams = (
    credential: CredentialPrincipal,
    input: RelayLabCaseTraceInput,
): PublicExecuteParams<UploadCourseCaseRequest> => ({
    request: {
        learnerId: credential.workspaceId,
        mutation: "relayLabCaseTrace",
        input: toCaseTraceInput(input),
    },
})

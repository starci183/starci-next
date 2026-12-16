import type { CredentialPrincipal, IdentityPrincipal } from "@modules/domain/identity"
import {
    toHarnessResultUpload,
    toLabFilesUpload,
    toLabGradeUpload,
    toLabTestsUpload,
    toStartCourseLabRequest,
    toRelayManifestWire,
    type SignedManifest,
    type UploadReceipt,
} from "@modules/domain/relay"
import type { ExecuteParams, PublicExecuteParams } from "@modules/platform/cqrs"
import type { StartCourseLabRequest } from "../../application/course-lab.contracts"
import type { GetRelayManifestRequest } from "../../application/get-relay-manifest.contracts"
import type { UploadRelayEventRequest } from "../../application/upload-relay-event.contracts"
import type {
    RelayLabBootInput,
    RelayLabFilesInput,
    RelayLabGradeInput,
    RelayLabTestsInput,
} from "./dto/relay-lab-event.input"
import type {
    RelayCheckResultInput,
    RelayCheckStartedInput,
    RelayLogInput,
    RelayManifestAckInput,
} from "./dto/relay-event.input"
import type { StartCourseLabInput } from "./dto/course-lab.input"
import type { RelayHarnessResultInput } from "./dto/relay-harness-result.input"
import type { RelayManifestInput } from "./dto/relay-manifest.input"
import type { RelayManifestType } from "./dto/relay-manifest.type"
import type { RelayUploadType } from "./dto/relay-upload.type"

/** Maps the credential and the task to the manifest query params (the device the tool-token credential proved). */
export const toGetRelayManifestParams = (
    credential: CredentialPrincipal,
    input: RelayManifestInput,
): PublicExecuteParams<GetRelayManifestRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        taskId: input.taskId,
        milestone: input.milestone,
        testCommand: input.testCommand,
        testReport: input.testReport,
        scenario: input.scenario,
        challenge: input.challenge,
        bugs: input.bugs,
        tool: input.tool,
    },
})

/** Maps a started check: the device is the one the tool-token credential proved (its learner the workspace, the device the subject). */
export const toCheckStartedParams = (
    credential: CredentialPrincipal,
    input: RelayCheckStartedInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: { kind: "check.started", ...input },
    },
})

/** Maps a check result: the device is the one the tool-token credential proved (its learner the workspace, the device the subject). */
export const toCheckResultParams = (
    credential: CredentialPrincipal,
    input: RelayCheckResultInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: { kind: "check.result", ...input },
    },
})

/** Maps a harness result to a check result of the relay. */
export const toHarnessResultParams = (
    credential: CredentialPrincipal,
    input: RelayHarnessResultInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: toHarnessResultUpload(input),
    },
})

/** Maps a log chunk: the device is the one the tool-token credential proved (its learner the workspace, the device the subject). */
export const toLogParams = (
    credential: CredentialPrincipal,
    input: RelayLogInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: { kind: "log", ...input },
    },
})

/** Maps a manifest ack: the device is the one the tool-token credential proved (its learner the workspace, the device the subject). */
export const toManifestAckParams = (
    credential: CredentialPrincipal,
    input: RelayManifestAckInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: { kind: "manifest.ack", ...input },
    },
})

/** Maps a signed manifest to its GraphQL type. */
export const toRelayManifestType = (signed: SignedManifest): RelayManifestType => toRelayManifestWire(signed)

/** Maps an upload receipt to its GraphQL type. */
export const toRelayUploadType = (receipt: UploadReceipt): RelayUploadType => ({
    eventId: receipt.eventId,
    accepted: receipt.accepted,
})

/** Maps a lab boot stage: the device is the one the tool-token credential proved. The event id doubles as the run id. */
export const toLabBootParams = (
    credential: CredentialPrincipal,
    input: RelayLabBootInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: {
            kind: "lab.boot",
            eventId: input.eventId,
            taskId: input.taskId,
            runId: input.runId,
            boot: {
                stage: input.stage,
                status: input.status,
                detail: input.detail,
                durationMs: input.durationMs,
            },
        },
    },
})

/** Maps one run of the visible tests of a lab. */
export const toLabTestsParams = (
    credential: CredentialPrincipal,
    input: RelayLabTestsInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: toLabTestsUpload(input),
    },
})

/** Maps the mirrored files of a lab. */
export const toLabFilesParams = (
    credential: CredentialPrincipal,
    input: RelayLabFilesInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: toLabFilesUpload(input),
    },
})

/** Maps the startCourseLab input and session to the command params. */
export const toStartCourseLabParams = (
    identity: IdentityPrincipal,
    input: StartCourseLabInput,
): ExecuteParams<StartCourseLabRequest> => ({
    request: toStartCourseLabRequest(input),
    principal: { id: identity.subject, role: "authenticated" },
})

/** Maps the signed result of a grading run: the tests are exactly the fields the device signed. */
export const toLabGradeParams = (
    credential: CredentialPrincipal,
    input: RelayLabGradeInput,
): PublicExecuteParams<UploadRelayEventRequest> => ({
    request: {
        device: { learnerId: credential.workspaceId, deviceId: credential.subject },
        upload: toLabGradeUpload(input),
    },
})

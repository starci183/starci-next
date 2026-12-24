import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the learning-api integration. */
export enum LearningApiErrorCode {
    /** learning-api could not be reached, or answered something that is not what was asked. */
    Unavailable = "LEARNING_API_UNAVAILABLE",
}

/** How each learning-api code travels. */
export const LEARNING_API_ERROR_KINDS: Record<LearningApiErrorCode, ErrorKind> = {
    [LearningApiErrorCode.Unavailable]: "unavailable",
}

/** The one error class of the learning-api integration. */
export class LearningApiError extends DomainError<LearningApiErrorCode> {}

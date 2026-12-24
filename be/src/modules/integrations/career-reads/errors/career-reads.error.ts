import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the career-reads integration. */
export enum CareerReadsErrorCode {
    /** career-api could not be reached, refused the read, or answered something that is not what was asked. */
    Unavailable = "CAREER_READS_UNAVAILABLE",
}

/** How each career-reads code travels. */
export const CAREER_READS_ERROR_KINDS: Record<CareerReadsErrorCode, ErrorKind> = {
    [CareerReadsErrorCode.Unavailable]: "unavailable",
}

/** The one error class of the career-reads integration. */
export class CareerReadsError extends DomainError<CareerReadsErrorCode> {}

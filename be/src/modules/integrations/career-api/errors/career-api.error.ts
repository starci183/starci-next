import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the career-api integration. */
export enum CareerApiErrorCode {
    /** career-api could not be reached, or answered something that is not what was asked. */
    Unavailable = "CAREER_API_UNAVAILABLE",
    /** career-api refused the device token: it is unknown or its device was revoked. */
    DeviceRefused = "CAREER_API_DEVICE_REFUSED",
}

/** How each career-api code travels. */
export const CAREER_API_ERROR_KINDS: Record<CareerApiErrorCode, ErrorKind> = {
    [CareerApiErrorCode.Unavailable]: "unavailable",
    [CareerApiErrorCode.DeviceRefused]: "unauthenticated",
}

/** The one error class of the career-api integration. */
export class CareerApiError extends DomainError<CareerApiErrorCode> {}

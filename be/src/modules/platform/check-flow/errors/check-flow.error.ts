import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** Codes of the check-flow capability. */
export enum CheckFlowErrorCode {
    /** A check-flow step ended the run early with a verdict. */
    Stopped = "CHECK_FLOW_STOPPED",
}

/** How each check-flow code travels. */
export const CHECK_FLOW_ERROR_KINDS: Record<CheckFlowErrorCode, ErrorKind> = {
    [CheckFlowErrorCode.Stopped]: "invalid",
}

/** Domain error raised by check-flow when a run stops early. */
export class CheckFlowError extends DomainError<CheckFlowErrorCode> {}

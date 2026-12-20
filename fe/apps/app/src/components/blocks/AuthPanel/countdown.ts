/** The seconds the learner waits before the emailed link can be sent again. */
export const RESEND_WAIT_SECONDS = 60

/** The resend wait as it stands: which sent email it counts for and how many seconds are left. */
export interface ResendCountdown {
    readonly key: string | undefined
    readonly left: number
}

/** A number of seconds as the `m:ss` clock beside the resend button. */
export const clockOf = (seconds: number): string =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

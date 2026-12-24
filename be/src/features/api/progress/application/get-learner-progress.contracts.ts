import type { ProgressLocale } from "@modules/domain/progress"

/** The request of the learnerProgress door. */
export interface GetLearnerProgressRequest {
    /** The caller's verified access token, passed on to the services that hold a part of the page. */
    readonly accessToken: string
    /** The locale of the lesson titles and of the harness titles. */
    readonly locale: ProgressLocale
}

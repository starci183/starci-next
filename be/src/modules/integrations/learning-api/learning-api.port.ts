/** What another app may ask learning-api about the holder of an access token. */
export interface LearningApiGateway {
    /** The status of every case of a lab for the learner of this access token; every failure throws a LearningApiError. */
    courseCaseStatuses(accessToken: string, lessonId: string): Promise<ReadonlyArray<string>>
}

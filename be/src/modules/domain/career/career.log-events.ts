/** Events the career capability records; fields are ids and codes, never a line, a grade or a learner's text. */
export enum CareerLogEvent {
    /** An Essentials item kept its grade because its lesson has not reached the career database. */
    RegradeSkipped = "career.regrade_skipped",
    /** Every practising Essentials item was looked at again: a run of `cli career regrade-essentials` ended. */
    EssentialsRegraded = "career.essentials_regraded",
    /** Every signed item was told to the other services again: a run of `cli career announce-experience` ended. */
    ExperienceAnnounced = "career.experience_announced",
}

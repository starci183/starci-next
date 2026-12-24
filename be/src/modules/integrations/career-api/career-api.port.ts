/** The device a token proves and the learner who paired it. */
export interface CareerApiDevice {
    /** Id of the device. */
    readonly deviceId: string
    /** Id of the learner the device acts for. */
    readonly learnerId: string
}

/** Whose data is read, and in which language. */
export interface CareerApiReadRequest {
    /** The access token of the learner who asks: career-api answers for that person only. */
    readonly accessToken: string
    /** The locale of the names and lines. */
    readonly locale: "vi" | "en"
}

/** One project of the learner, as career-api counts it. */
export interface CareerProjectView {
    /** The project id. */
    readonly id: string
    /** The project name. */
    readonly name: string
    /** Concepts proved. */
    readonly provedConceptCount: number
    /** Concepts with machine results only. */
    readonly practisingConceptCount: number
    /** Concepts the milestones list. */
    readonly conceptCount: number
    /** Milestones done. */
    readonly doneMilestoneCount: number
    /** Milestones of the project. */
    readonly milestoneCount: number
}

/** One concept the learner proved in a project. */
export interface CareerProvedConceptView {
    /** The project id. */
    readonly projectId: string
    /** The concept id. */
    readonly conceptId: string
    /** When it was proved, ISO 8601. */
    readonly provedAt: string
}

/** The projects of the learner and the concepts proved in them. */
export interface CareerProjectsView {
    /** The projects. */
    readonly projects: ReadonlyArray<CareerProjectView>
    /** The proved concepts. */
    readonly proved: ReadonlyArray<CareerProvedConceptView>
}

/** One verified experience item of the learner. */
export interface CareerVerifiedItemView {
    /** The item id. */
    readonly itemId: string
    /** The signed line in the asked locale, else the subject of the item. */
    readonly title: string
    /** When it was signed, ISO 8601. */
    readonly signedAt: string
}

/** What another app may ask career-api about the holder of a device token or of an access token; every failure throws a CareerApiError. */
export interface CareerApiGateway {
    /** The device this token proves now; a revoked or unknown token throws a CareerApiError too. */
    relayDeviceSelf(deviceToken: string): Promise<CareerApiDevice>
    /** The projects of the learner and the concepts proved in them. */
    projects(request: CareerApiReadRequest): Promise<CareerProjectsView>
    /** The verified experience items of the learner that carry a signature. */
    verifiedItems(request: CareerApiReadRequest): Promise<ReadonlyArray<CareerVerifiedItemView>>
}

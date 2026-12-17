/** Identifiers of the harness schema formats. */
export interface HarnessSchemaIds {
    readonly build: "starci/harness-build"
    readonly probe: "starci/harness-probe"
    readonly trap: "starci/harness-trap"
}

/** Schema identifiers shared by the harness content importer and the learner relay. */
export const HARNESS_SCHEMA: HarnessSchemaIds = {
    build: "starci/harness-build",
    probe: "starci/harness-probe",
    trap: "starci/harness-trap",
}

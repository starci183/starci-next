/** Identifiers of the harness schema formats. */
export interface HarnessSchemaIds {
    /** The schema string a build's stages file must carry; the importer rejects a build file that says anything else. */
    readonly build: "starci/harness-build"
    /** The schema string a probe file must carry for the doctor and the relay to accept it. */
    readonly probe: "starci/harness-probe"
    /** The schema string a trap file must carry for the trap checks to accept it. */
    readonly trap: "starci/harness-trap"
}

/** Schema identifiers shared by the harness content importer and the learner relay. */
export const HARNESS_SCHEMA: HarnessSchemaIds = {
    build: "starci/harness-build",
    probe: "starci/harness-probe",
    trap: "starci/harness-trap",
}

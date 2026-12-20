import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the harness reader port consumed by the relay feed service. */
export const RELAY_HARNESS_READER: unique symbol = Symbol("domain.relay.harness-reader")

/** One relayed harness run row returned by `RelayHarnessService`. */
export interface RelayHarnessRunRow {
    /** Id of the harness task the run belongs to, such as `harness:build:<id>`. */
    readonly taskId: string
    /** Id of the check the run recorded. */
    readonly checkId: string
    /** Optional reference the recording client attached to the run, or null when it attached none. */
    readonly ref: string | null
    /** Verdict of the check: true when it passed, false when it failed. */
    readonly passed: boolean
    /** Commit the run was made against, or null when it is unknown. */
    readonly commit: string | null
    /** Short reason recorded with the verdict, or null when none was recorded. */
    readonly why: string | null
    /** Structured extra facts of the run, such as the list of shortcuts seen; null when none were recorded. */
    readonly detail: Record<string, unknown> | null
    /** Moment the run was recorded, as an ISO-8601 timestamp. */
    readonly at: string
}

/** Runtime metadata of a harness build. */
export interface RelayHarnessBuildRuntime {
    /** Folder the build runs in, relative to the repository. */
    readonly dir: string
    /** Command that installs the build's dependencies. */
    readonly install: string
    /** Command that runs the build's end-to-end checks. */
    readonly e2e: string
    /** Path of the report the end-to-end command writes. */
    readonly report: string
}

/** One environment key group needed by a harness build. */
export interface RelayHarnessBuildKey {
    /** Name of the environment key group the build needs. */
    readonly id: string
    /** Environment keys, any one of which satisfies the group. */
    readonly anyOf: ReadonlyArray<string>
}

/** One build stage as read from the harness catalog. */
export interface RelayHarnessBuildStage {
    /** Id of the stage, as the catalog names it. */
    readonly id: string
    /** Ids of the end-to-end checks this stage runs. */
    readonly e2e: ReadonlyArray<string>
}

/** One harness build record as read by the relay manifest builder. */
export interface RelayHarnessBuild {
    /** Id of the harness build, the part that follows `harness:build:` in a task id. */
    readonly id: string
    /** How the build installs and runs: folder, install, end-to-end command and report. */
    readonly runtime: RelayHarnessBuildRuntime
    /** Environment key groups the build requires. */
    readonly keys: ReadonlyArray<RelayHarnessBuildKey>
    /** Stages the build runs, each with its end-to-end check ids. */
    readonly stages: ReadonlyArray<RelayHarnessBuildStage>
}

/** A packed harness tarball ready for manifest signing. */
export interface RelayHarnessPack {
    /** SHA-256 hex digest of the pack content. */
    readonly sha256: string
    /** Version label of the pack, from which the manifest derives its commit. */
    readonly commit: string
    /** Raw tarball bytes of the pack. */
    readonly content: Uint8Array
}

/** Pack kind requested from the harness reader. */
export type RelayHarnessPackKind = "build" | "doctor-pack" | "trap"

/** Port for reading harness builds and packs without coupling to the core context. */
export interface RelayHarnessReaderPort {
    /** Lists the harness builds stored for the relay, as the manifest builder reads them. */
    storedBuilds(): Promise<ReadonlyArray<RelayHarnessBuild>>
    /** Returns the tarball of one pack kind and key, with its digest and commit. */
    pack(kind: RelayHarnessPackKind, key: string): Promise<RelayHarnessPack>
}

/** Injects the optional harness reader port. */
export const InjectRelayHarnessReader = (): TypedParameterDecorator<RelayHarnessReaderPort> =>
    injector<RelayHarnessReaderPort>(RELAY_HARNESS_READER)

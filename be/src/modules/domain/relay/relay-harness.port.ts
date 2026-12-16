import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the harness reader port consumed by the relay feed service. */
export const RELAY_HARNESS_READER: unique symbol = Symbol("domain.relay.harness-reader")

/** One relayed harness run row returned by `RelayHarnessService`. */
export interface RelayHarnessRunRow {
    readonly taskId: string
    readonly checkId: string
    readonly ref: string | null
    readonly passed: boolean
    readonly commit: string | null
    readonly why: string | null
    readonly detail: Record<string, unknown> | null
    readonly at: string
}

/** Runtime metadata of a harness build. */
export interface RelayHarnessBuildRuntime {
    readonly dir: string
    readonly install: string
    readonly e2e: string
    readonly report: string
}

/** One environment key group needed by a harness build. */
export interface RelayHarnessBuildKey {
    readonly id: string
    readonly anyOf: ReadonlyArray<string>
}

/** One build stage as read from the harness catalog. */
export interface RelayHarnessBuildStage {
    readonly id: string
    readonly e2e: ReadonlyArray<string>
}

/** One harness build record as read by the relay manifest builder. */
export interface RelayHarnessBuild {
    readonly id: string
    readonly runtime: RelayHarnessBuildRuntime
    readonly keys: ReadonlyArray<RelayHarnessBuildKey>
    readonly stages: ReadonlyArray<RelayHarnessBuildStage>
}

/** A packed harness tarball ready for manifest signing. */
export interface RelayHarnessPack {
    readonly sha256: string
    readonly commit: string
    readonly content: Uint8Array
}

/** Pack kind requested from the harness reader. */
export type RelayHarnessPackKind = "build" | "doctor-pack" | "trap"

/** Port for reading harness builds and packs without coupling to the core context. */
export interface RelayHarnessReaderPort {
    storedBuilds(): Promise<ReadonlyArray<RelayHarnessBuild>>
    pack(kind: RelayHarnessPackKind, key: string): Promise<RelayHarnessPack>
}

/** Injects the optional harness reader port. */
export const InjectRelayHarnessReader = (): TypedParameterDecorator<RelayHarnessReaderPort> =>
    injector<RelayHarnessReaderPort>(RELAY_HARNESS_READER)

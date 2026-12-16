import type { HarnessTool } from "./harness.contracts"

/** A bound repository reference for a harness build. */
export interface HarnessBindingRef {
    /** The GitHub repository, `owner/name`. */
    readonly repository: string
    /** The binding id the workflow sends. */
    readonly bindingId: string
}

/** Optional learner id for public or authenticated harness reads. */
export type OptionalLearnerId = string | undefined

/** Optional tool filter for harness trial reads. */
export type OptionalHarnessTool = HarnessTool | null

/** Stored content kinds that carry a downloadable pack tarball. */
export type HarnessPackKind = "build" | "trap" | "doctor-pack"

/** A shortcut summary shown on a trap view. */
export interface HarnessTrapShortcutView {
    /** Shortcut id. */
    readonly id: string
    /** Localized shortcut title. */
    readonly title: string
}

import type { Type } from "@nestjs/common"
import type { SeedFollowUp, SeedSet } from "./seed.contracts"

/** The options of the data standard glue. */
export interface SeedOptions {
    /** The classes of the sets the database store holds, each a provider that implements `SeedSet`. */
    readonly sets?: ReadonlyArray<Type<SeedSet>>
    /** The classes that run once after an import, in this order; the module exports them for a command that repeats their work. */
    readonly followUps?: ReadonlyArray<Type<SeedFollowUp>>
}

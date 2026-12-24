import type { RelayLabContractPort } from "@modules/domain/relay"

/** The lab contract of a lesson as the relay's lab port answers it, or null when the lesson has no lab. */
export type MaybeCareerLabContract = Awaited<ReturnType<RelayLabContractPort["getContract"]>>

/** The lab contract of a lesson as the relay builds its manifests from it. */
export type CareerLabContract = NonNullable<MaybeCareerLabContract>

/** One file of a cut of a lab, as the relay's lab port hands it on. */
export type CareerLabFile = Awaited<ReturnType<RelayLabContractPort["getLabFiles"]>>[number]

/** One hidden grading file of a lab, as the relay's lab port hands it on. */
export type CareerLabHiddenFile = Awaited<ReturnType<RelayLabContractPort["getHiddenFiles"]>>[number]

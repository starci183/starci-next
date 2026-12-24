import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { RelayLabContract, RelayLabCut, RelayLabFile, RelayLabHiddenFile } from "./relay-lab.contracts"

/** Token of the port that answers the lab contract of a lesson; the app that composes the relay names the class behind it. */
export const RELAY_LAB_CONTRACT: unique symbol = Symbol("domain.relay.lab-contract")

/** Nullable lab contract returned by `RelayLabContractPort.getContract`. */
export type MaybeRelayLabContract = RelayLabContract | null

/** What the relay asks about a lab: its contract, the files of its two cuts, its hidden grading files and ids. */
export interface RelayLabContractPort {
    /** The lab contract of a lesson of a course, or null when the lesson has no lab (or the course does not exist). */
    getContract(courseId: string, lessonId: string): Promise<MaybeRelayLabContract>
    /**
     * The files of one cut of the lab, paths relative to the cut: `bugs` is the lesson branch (`bugs/source/` of the seed standard,
     * what the learner gets), `solution` is the solution (`source/`) and `framework:nestjs` is the NestJS version
     * (`framework/nestjs/`); both open after a passing submission. Never a hidden file. Empty when the lab has no such cut.
     */
    getLabFiles(courseId: string, lessonId: string, cut: RelayLabCut): Promise<ReadonlyArray<RelayLabFile>>
    /**
     * The hidden grading files of the lesson's lab: each `path` is already under the contract's `grading.into` and each `sha256` is
     * that of its text. Empty when it has none. Never read for the web.
     */
    getHiddenFiles(courseId: string, lessonId: string): Promise<ReadonlyArray<RelayLabHiddenFile>>
    /** The ids of the hidden tests the grading files hold; a grade result must name each exactly once. Empty when it has none. */
    getHiddenTestIds(courseId: string, lessonId: string): Promise<ReadonlyArray<string>>
    /**
     * True when the lesson is free by the course capability's own rule (owner 2026-11-29: its concept stands in a cluster the live concept
     * graph marks `free`), so its lab needs no Premium. The relay asks it only when the entitlement question says no.
     */
    getIsFreeLesson(lessonId: string): Promise<boolean>
}

/** Injects the lab contract port. Parameter type: RelayLabContractPort. */
export const InjectRelayLabContract = (): TypedParameterDecorator<RelayLabContractPort> =>
    injector<RelayLabContractPort>(RELAY_LAB_CONTRACT)

import { Injectable } from "@nestjs/common"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { RelayLabContract, RelayLabCut, RelayLabFile, RelayLabHiddenFile } from "./relay-lab.contracts"

/**
 * Token of the port that answers the lab contract of a lesson. The course capability provides it from a global module and exports it;
 * the relay asks for it as an optional dependency and falls back to `RelayLabContractUnconfiguredAdapter`, so the app boots without it.
 */
export const RELAY_LAB_CONTRACT: unique symbol = Symbol("domain.relay.lab-contract")

/** Nullable lab contract returned by `RelayLabContractPort.contractOf`. */
export type MaybeRelayLabContract = RelayLabContract | null

/** What the relay asks the course capability about a lab: its contract, the files of its two cuts, its hidden grading files and ids. */
export interface RelayLabContractPort {
    /** The lab contract of a lesson of a course, or null when the lesson has no lab (or the course does not exist). */
    contractOf(courseId: string, lessonId: string): Promise<MaybeRelayLabContract>
    /**
     * The files of one cut of the lab, paths relative to the cut: `bugs` is the lesson branch (`bugs/source/` of the seed standard,
     * what the learner gets), `solution` is the solution (`source/`) and `framework:nestjs` is the NestJS version
     * (`framework/nestjs/`); both open after a passing submission. Never a hidden file. Empty when the lab has no such cut.
     */
    labFilesOf(courseId: string, lessonId: string, cut: RelayLabCut): Promise<ReadonlyArray<RelayLabFile>>
    /**
     * The hidden grading files of the lesson's lab: each `path` is already under the contract's `grading.into` and each `sha256` is
     * that of its text. Empty when it has none. Never read for the web.
     */
    hiddenOf(courseId: string, lessonId: string): Promise<ReadonlyArray<RelayLabHiddenFile>>
    /** The ids of the hidden tests the grading files hold; a grade result must name each exactly once. Empty when it has none. */
    hiddenTestIdsOf(courseId: string, lessonId: string): Promise<ReadonlyArray<string>>
    /**
     * True when the learner has every happy and unhappy case of the lesson's lab green (each case's newest run green, in an unlocked
     * case). A submission is graded only then: the page gates on the same states, and the server must not trust the page.
     */
    casesGreenOf(learnerId: string, courseId: string, lessonId: string): Promise<boolean>
    /**
     * True when the lesson is free by the course capability's own rule (owner 2026-11-29: its concept stands in a cluster the live concept
     * graph marks `free`), so its lab needs no Premium. The relay asks it only when the entitlement question says no.
     */
    freeLessonOf(lessonId: string): Promise<boolean>
}

/** Injects the lab contract port. Parameter type: RelayLabContractPort. */
export const InjectRelayLabContract = (): TypedParameterDecorator<RelayLabContractPort> =>
    injector<RelayLabContractPort>(RELAY_LAB_CONTRACT)

/** Plain default lab contract fallback used when no course capability is bound. */
export const UNCONFIGURED_RELAY_LAB_CONTRACT: RelayLabContractPort = {
    contractOf: () => Promise.resolve(null),
    labFilesOf: () => Promise.resolve([]),
    hiddenOf: () => Promise.resolve([]),
    hiddenTestIdsOf: () => Promise.resolve([]),
    casesGreenOf: () => Promise.resolve(false),
    freeLessonOf: () => Promise.resolve(false),
}

@Injectable()
/** The default lab contract port: no course capability is bound, so no lesson has a lab and the app still boots. */
export class RelayLabContractUnconfiguredAdapter implements RelayLabContractPort {
    /** Answers that no lesson has a lab. */
    contractOf(): Promise<MaybeRelayLabContract> {
        return Promise.resolve(null)
    }

    /** Answers that no lab has files. */
    labFilesOf(): Promise<ReadonlyArray<RelayLabFile>> {
        return Promise.resolve([])
    }

    /** Answers that no lab has hidden files. */
    hiddenOf(): Promise<ReadonlyArray<RelayLabHiddenFile>> {
        return Promise.resolve([])
    }

    /** Answers that no lab has hidden tests. */
    hiddenTestIdsOf(): Promise<ReadonlyArray<string>> {
        return Promise.resolve([])
    }

    /** Answers that no case is green: without the course capability there is nothing to submit. */
    casesGreenOf(): Promise<boolean> {
        return Promise.resolve(false)
    }

    /** Answers that no lesson is free: without the course capability the entitlement question alone decides. */
    freeLessonOf(): Promise<boolean> {
        return Promise.resolve(false)
    }
}

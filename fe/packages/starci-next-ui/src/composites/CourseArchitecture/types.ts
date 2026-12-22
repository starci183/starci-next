import type { NarrationTerm } from "../Narration"

/** A piece of a sentence: plain words, or a name set as inline code (a file path, a service id). */
export type CourseArchitectureSegment = { readonly text: string; readonly isCode: boolean }

/** One step of the business flow of an order, led by the icon the record names. */
export type CourseArchitectureStepView = {
    readonly id: string
    readonly text: string
    readonly icon: string
}

/** One request the learner file sends: its number, the function that sends it, the real endpoint and what it does in business words. */
export type CourseArchitectureRequestRowView = {
    readonly id: string
    readonly n: string
    readonly call: string
    readonly endpoint: string
    readonly does: string
}

/** One learner file as a card: its path, its role, its code excerpt and the lines that send a request. */
export type CourseArchitectureFileView = {
    readonly id: string
    readonly path: string
    readonly role: string
    readonly code: string
    readonly language: string
    readonly start: number
    readonly marked: ReadonlyArray<number>
    readonly note: string
}

/** One case of the lab as a situation the learner's system meets: normal cases first, then the failure cases. */
export type CourseArchitectureSituationView = {
    readonly id: string
    readonly title: string
    readonly isNormal: boolean
    readonly situation: string
    readonly icon: string
}

type CourseArchitectureFileLine = { readonly id: string; readonly path: string; readonly role: string }

/** What the static Architecture page draws: business, architecture, why the plain approach fails, the learner's code, the situations. */
export type CourseArchitectureView = {
    readonly hasArchitecture: boolean
    readonly flowTitle: string
    readonly flow: ReadonlyArray<CourseArchitectureStepView>
    readonly diagram: string
    readonly why: string
    readonly codeTitle: string
    readonly codeLead: ReadonlyArray<CourseArchitectureSegment>
    readonly fileLines: ReadonlyArray<CourseArchitectureFileLine>
    readonly files: ReadonlyArray<CourseArchitectureFileView>
    readonly requests: ReadonlyArray<CourseArchitectureRequestRowView>
    readonly situations: ReadonlyArray<CourseArchitectureSituationView>
    readonly terms: ReadonlyArray<NarrationTerm>
}

/** The words of the Architecture page. */
export type CourseArchitectureLabels = {
    readonly codeCopy: string
    readonly codeCopied: string
    readonly codeCopyFailed: string
    readonly diagramTitle: string
    readonly diagramLabel: string
    readonly diagramError: string
    readonly diagramCaption: string
    readonly diagramCalls: string
    readonly diagramData: string
    readonly diagramEdit: string
    readonly diagramTo: string
    readonly whyTitle: string
    readonly requestsLabel: string
    readonly numberColumn: string
    readonly callColumn: string
    readonly endpointColumn: string
    readonly doesColumn: string
    readonly situationsTitle: string
    readonly situationsNote: string
    readonly situationsHappy: string
    readonly situationsUnhappy: string
    readonly empty: string
}

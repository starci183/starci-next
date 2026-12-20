import type { FlexTextValue } from "./course-lab-record-text.contracts"

/** Endpoint pair in architecture requests. */
export interface CourseLabEndpoint {
    /** HTTP method of the endpoint, such as GET or POST. */
    readonly method: string
    /** URL path of the endpoint. */
    readonly path: string
    readonly [key: string]: unknown
}

/** Request step in architecture. */
export interface CourseLabArchitectureRequest {
    /** Step number of this request in the architecture flow. */
    readonly n: number
    /** Name of the service or component that sends the request. */
    readonly from: string
    /** Name of the service or component that receives the request. */
    readonly to: string
    /** HTTP method the request uses. */
    readonly method: string
    /** URL path the request calls. */
    readonly path: string
    /** What the request does, in Vietnamese and English. */
    readonly does: FlexTextValue
    /** Endpoint that reverses this request; null or undefined when the request cannot be undone. */
    readonly undo?: CourseLabEndpoint | null | undefined
    readonly [key: string]: unknown
}

/** Line excerpt range in architecture. */
export interface CourseLabExcerpt {
    /** First line of the excerpted range in the file. */
    readonly from: number
    /** Last line of the excerpted range in the file. */
    readonly to: number
    readonly [key: string]: unknown
}

/** Line mark in architecture. */
export interface CourseLabMark {
    /** Line of the learner file the mark points to. */
    readonly line: number
    /** Number of the architecture request this mark links to. */
    readonly request: number
    readonly [key: string]: unknown
}

/** Learner file entry in architecture. */
export interface CourseLabLearnerFile {
    /** Path of the learner file inside the lab project. */
    readonly path: string
    /** What this file does in the architecture, in Vietnamese and English. */
    readonly role: FlexTextValue
    /** Line range of this file to show; undefined falls back to the learner excerpt for the main file. */
    readonly excerpt?: CourseLabExcerpt | undefined
    /** Line marks that link lines of this file to architecture requests. */
    readonly marks?: ReadonlyArray<CourseLabMark> | undefined
    readonly [key: string]: unknown
}

/** Architecture flow step. */
export interface CourseLabArchitectureFlowStep {
    /** Vietnamese label of the flow step. */
    readonly vi: string
    /** English label of the flow step; undefined when not translated. */
    readonly en?: string | undefined
    /** Icon name shown for the flow step. */
    readonly icon: string
    readonly [key: string]: unknown
}

/** Architecture learner section. */
export interface CourseLabArchitectureLearner {
    /** Description of the learner's current architecture state; undefined when not written. */
    readonly now?: FlexTextValue | undefined
    /** Line range the learner sees in the main learner file. */
    readonly excerpt: CourseLabExcerpt
    /** Line marks in the learner's main file that link to architecture requests. */
    readonly marks: ReadonlyArray<CourseLabMark>
    /** Extra learner files beyond the main file; undefined when there are none. */
    readonly files?: ReadonlyArray<CourseLabLearnerFile> | undefined
    readonly [key: string]: unknown
}

/** Architecture block in a lab record. */
export interface CourseLabArchitecture {
    /** Ordered steps of the architecture flow shown to the learner. */
    readonly flow: ReadonlyArray<CourseLabArchitectureFlowStep>
    /** Requests in the architecture, each linking two components. */
    readonly requests: ReadonlyArray<CourseLabArchitectureRequest>
    /** Named lists of table or field names, keyed by the table they describe. */
    readonly tables: Readonly<Record<string, ReadonlyArray<string>>>
    /** Explanation of why the architecture is designed this way. */
    readonly why: FlexTextValue
    /** Learner section that shows the learner's own files and marks. */
    readonly learner: CourseLabArchitectureLearner
    readonly [key: string]: unknown
}

/** A text of the lab contract in both languages. */
export interface CourseLabContractText {
    /** The Vietnamese text. */
    readonly vi: string
    /** The English text. */
    readonly en: string
}

/** One chaos switch of the lab: its id, the commands that turn it on and off, and the label the learner reads. */
export interface CourseLabContractChaos {
    /** The switch id. */
    readonly id: string
    /** The command that turns the switch on. */
    readonly on: string
    /** The command that turns the switch off. */
    readonly off: string
    /** The label the web shows. */
    readonly label: CourseLabContractText
}

/** One visible test of the lab: its id and its name. */
export interface CourseLabContractTest {
    /** The test id. */
    readonly id: string
    /** The test name the learner reads. */
    readonly name: CourseLabContractText
}

/** How the visible tests run: the command, the command of one test (it contains `{id}`), the JUnit report and the timeout. */
export interface CourseLabContractRun {
    /** The command that runs every visible test. */
    readonly command: string
    /** The command of one test, with `{id}` where its id goes. */
    readonly scenario: string
    /** The JUnit report the command writes, relative to `dir`. */
    readonly report: string
    /** The time a run may take, in milliseconds. */
    readonly timeoutMs: number
}

/** The steps and the faults of the hidden grader: a cell is one fault injected at one step. */
export interface CourseLabContractMatrix {
    /** The step ids in the order of the grid's rows. */
    readonly steps: ReadonlyArray<string>
    /** The fault ids in the order of the grid's columns. */
    readonly faults: ReadonlyArray<string>
}

/** How the hidden tests of the lab run. */
export interface CourseLabContractGrading {
    /** The command that runs the hidden tests. */
    readonly command: string
    /** The folder every hidden file lives under, relative to `dir`. */
    readonly into: string
    /** The JUnit report of the grading, relative to `dir`; absent means the report of the visible tests. */
    readonly report?: string
    /** The hidden scenario ids the grading reports. */
    readonly scenarios: ReadonlyArray<string>
    /** The matrix the grader judges; absent when the lab grades none. */
    readonly matrix?: CourseLabContractMatrix
}

/** A framework the lab has a version for. */
export type CourseLabFramework = "nestjs"

/**
 * The contract of a live lab as learning announces it in `learning.course-lab-published`: a JSON document the relay's service reads into
 * its own shape. It names no hidden file.
 */
export interface CourseLabContract {
    /** The lab's id in its course. */
    readonly lab: string
    /** The branch the learner's files come from. */
    readonly branch: string
    /** The commit the files were taken at, or null when the lab is not pinned. */
    readonly commit: string | null
    /** The project folder inside the lab folder. */
    readonly dir: string
    /** The compose file, relative to `dir`. */
    readonly compose: string
    /** The compose project name. */
    readonly project: string
    /** The compose services whose logs are streamed. */
    readonly services: ReadonlyArray<string>
    /** How the visible tests run. */
    readonly test: CourseLabContractRun
    /** The files the learner edits. */
    readonly files: ReadonlyArray<string>
    /** The one file the learner writes the lesson's logic in; absent when the lab names none. */
    readonly learnerFile?: string
    /** The frameworks the lab has a version for; absent when it has none. */
    readonly frameworks?: ReadonlyArray<CourseLabFramework>
    /** Every chaos switch. */
    readonly chaos: ReadonlyArray<CourseLabContractChaos>
    /** The visible tests. */
    readonly tests: ReadonlyArray<CourseLabContractTest>
    /** How the hidden tests run, or null when the lab is not graded. */
    readonly grading: CourseLabContractGrading | null
}

/** One file the learner is given: its path and its text. */
export interface CourseLabCutFile {
    /** The path, relative and posix. */
    readonly path: string
    /** The file text. */
    readonly text: string
}

/** One hidden grading file: its path under `grading.into`, the SHA-256 (hex) of its text and the text. */
export interface CourseLabHiddenFile {
    /** The path, relative and posix. */
    readonly path: string
    /** The SHA-256 (hex) of the text bytes. */
    readonly sha256: string
    /** The file text. */
    readonly text: string
}

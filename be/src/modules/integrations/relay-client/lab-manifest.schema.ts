import { z } from "zod"

/** The schema id a lab@2 manifest declares; any other value is not this format. */
export const LAB_MANIFEST_SCHEMA_ID: string = "starci-next-labs/lab@2"

/** The file name of the manifest at the lab root. */
export const LAB_MANIFEST_FILE: string = "starci-lab.yaml"

/** Localized Vietnamese/English text pair. */
export interface LabManifestText {
    /** The Vietnamese wording shown to learners who use Vietnamese. */
    readonly vi: string
    /** The English wording shown to learners who use English. */
    readonly en: string
}

/** Chaos switch map for a lab case. */
export type LabManifestChaos = Record<string, string | number | boolean>

/** One service declared in `stack.services`. */
export interface LabManifestService {
    /** Slug the other services and the test runner use to refer to this service. */
    readonly id: string
    /** TCP port the service listens on inside the lab, from 1 to 65535. */
    readonly port: number
    /** Slug of the database this service uses, or undefined when it has none. */
    readonly db?: string | undefined
    /** Slugs of other services or deps this service calls, or undefined when it calls none. */
    readonly uses?: ReadonlyArray<string> | undefined
    /** What the service does in the lab, shown to the learner. */
    readonly role: string
}

/** One backing dependency declared in `stack.deps`. */
export interface LabManifestDep {
    /** Slug the other services use to refer to this backing dependency. */
    readonly id: string
    /** Container image reference the dependency is started from. */
    readonly image: string
    /** What the dependency is for in the lab, shown to the learner. */
    readonly role: string
}

/** Test runner declaration of a lab@2 manifest. */
export interface LabManifestTest {
    /** Shell command that runs the lab's tests. */
    readonly command: string
    /** Shell command that runs selected cases; it must contain the `{ids}` placeholder. */
    readonly cases: string
    /** Path inside the lab to the JUnit report the test command writes. */
    readonly report: string
    /** Upper limit in milliseconds for one test run before it is stopped. */
    readonly timeoutMs: number
    /** Shell command that installs the lab's dependencies, or undefined when none are needed. */
    readonly install?: string | undefined
}

/** Happy case declaration. */
export interface LabManifestHappyCase {
    /** Slug that names this case in the test command and in reports. */
    readonly id: string
    /** Bilingual title shown for the case. */
    readonly title: LabManifestText
    /** Switches to set while the case runs, or null or undefined when it sets none. */
    readonly chaos?: LabManifestChaos | null | undefined
    /** Slugs of the invariants the case must keep true. */
    readonly invariants: ReadonlyArray<string>
    /** Git ref of the reference solution for this case, or undefined when none is given. */
    readonly ref?: string | undefined
}

/** One hint level. */
export interface LabManifestHint {
    /** The Vietnamese text of the hint, always present. */
    readonly vi: string
    /** The English text of the hint, or undefined when the hint is written in Vietnamese only. */
    readonly en?: string | undefined
}

/** MCP assistant guidance for an unhappy case. */
export interface LabManifestCaseMcp {
    /** Phrases the MCP assistant may explain for this case. */
    readonly explain: ReadonlyArray<string>
    /** Slugs of the inspect views the MCP assistant may open for this case. */
    readonly inspect: ReadonlyArray<string>
}

/** Unhappy case declaration. */
export interface LabManifestUnhappyCase {
    /** Slug that names this case in the test command and in reports. */
    readonly id: string
    /** Bilingual title shown for the case. */
    readonly title: LabManifestText
    /** Switches to set while the case runs, or null or undefined when it sets none. */
    readonly chaos?: LabManifestChaos | null | undefined
    /** Slugs of the invariants the case must keep true. */
    readonly invariants: ReadonlyArray<string>
    /** Git ref of the commit that shows the fix for this case's failure. */
    readonly ref: string
    /** The lesson the learner takes from breaking this way. */
    readonly teaches: string
    /** The three hint levels for this case, in the order the manifest lists them. */
    readonly hints: ReadonlyArray<LabManifestHint>
    /** The MCP assistant guidance for this case. */
    readonly mcp: LabManifestCaseMcp
}

/** Reference fix ladder declaration. */
export interface LabManifestLadder {
    /** Git ref of the starting point the learner's work is compared from. */
    readonly base: string
    /** Git refs of the intermediate fix steps, in the order they are climbed. */
    readonly refs: ReadonlyArray<string>
    /** Git ref of the final, complete version of the lab. */
    readonly main: string
}

/** Hidden grader matrix. */
export interface LabManifestGraderMatrix {
    /** Slugs of the steps the hidden grader runs in each combination. */
    readonly steps: ReadonlyArray<string>
    /** Slugs of the faults the hidden grader injects in each combination. */
    readonly faults: ReadonlyArray<string>
}

/** Hidden grader declaration. */
export interface LabManifestGrader {
    /** Path inside the lab to the hidden grader file, which the learner does not see. */
    readonly file: string
    /** Shell command that runs the hidden grader. */
    readonly command: string
    /** Path inside the lab to the grader's JUnit report, or undefined when it writes none. */
    readonly report?: string | undefined
    /** The steps and faults the grader combines when it grades. */
    readonly matrix: LabManifestGraderMatrix
}

/** Read-only loopback inspect view. */
export interface LabManifestInspectView {
    /** Slug that the case's MCP guidance uses to name this view. */
    readonly id: string
    /** Localhost http address of the view, which may hold `{name}` placeholders. */
    readonly url: string
}

/** One framework mapping entry. */
export interface LabManifestFrameworkMapEntry {
    /** Path or name in the base framework variant that is replaced. */
    readonly from: string
    /** Path or name in the chosen framework variant that replaces it. */
    readonly to: string
}

/** Framework variant entry. */
export interface LabManifestFrameworkEntry {
    /** Name of the lab variant that runs on this framework. */
    readonly lab: string
    /** The renames that turn the base lab into this framework's variant. */
    readonly map: ReadonlyArray<LabManifestFrameworkMapEntry>
}

/** Stack section of a lab@2 manifest. */
export interface LabManifestStack {
    /** Programming language the lab is written in, such as typescript. */
    readonly language: string
    /** Runtime the lab's code runs on, such as a Node.js version. */
    readonly runtime: string
    /** Name of the test framework the lab's tests use. */
    readonly test: string
    /** The services the lab starts; at least one is required. */
    readonly services: ReadonlyArray<LabManifestService>
    /** The backing dependencies the lab starts alongside its services. */
    readonly deps: ReadonlyArray<LabManifestDep>
}

/** MCP section of a lab@2 manifest. */
export interface LabManifestMcp {
    /** The read-only loopback views the MCP assistant may inspect. */
    readonly inspect: ReadonlyArray<LabManifestInspectView>
}

/** Parsed lab@2 manifest shape. */
export interface LabManifestData {
    /** Format identifier; always the lab@2 schema id, which marks the file as this format. */
    readonly schema: "starci-next-labs/lab@2"
    /** Slug of the lab, which names its folder and its starci-lab.yaml entry. */
    readonly lab: string
    /** Slug of the course the lab belongs to, or undefined when it belongs to none. */
    readonly course?: string | undefined
    /** Slug of the lesson that introduces the lab. */
    readonly lessonId: string
    /** Slug of the concept the lab teaches. */
    readonly concept: string
    /** Slugs of the concepts the learner must know before the lab. */
    readonly requires: ReadonlyArray<string>
    /** The language, runtime, test framework, services and deps the lab runs on. */
    readonly stack: LabManifestStack
    /** Path inside the lab to the file the learner edits. */
    readonly learnerFile: string
    /** Paths inside the lab that only the grader may read or change, or undefined when there are none. */
    readonly graderOnly?: ReadonlyArray<string> | undefined
    /** How the lab's own tests are run and installed. */
    readonly test: LabManifestTest
    /** The cases where the learner's work should pass. */
    readonly happy: ReadonlyArray<LabManifestHappyCase>
    /** The cases where the lab breaks on purpose so the learner can find and fix the fault. */
    readonly unhappy: ReadonlyArray<LabManifestUnhappyCase>
    /** The git refs the learner's work is compared against, from base to main. */
    readonly ladder: LabManifestLadder
    /** The hidden grader that checks the learner's work. */
    readonly grader: LabManifestGrader
    /** The MCP assistant's loopback views for this lab. */
    readonly mcp: LabManifestMcp
    /** The framework variants of the lab, keyed by framework name, or undefined when there is one. */
    readonly framework?: Record<string, LabManifestFrameworkEntry> | undefined
}

const SLUG = z.string().max(64).regex(/^[a-z0-9][a-z0-9-]{0,63}$/u, "a lowercase slug (a-z, 0-9, -)")

const GIT_REF = z
    .string()
    .max(100)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/u, "a git ref (letters, digits, . _ / -)")
    .refine((ref) => !ref.includes(".."), "a git ref without '..'")

const LAB_PATH = z
    .string()
    .max(200)
    .regex(/^[A-Za-z0-9._/-]{1,200}$/u, "a relative path (letters, digits, . _ / -)")
    .refine((path) => !path.startsWith("/") && !path.split("/").includes(".."), "a path inside the lab")

const COMMAND = z.string().max(400).regex(/^[^\r\n\0]{1,400}$/u, "one command line of at most 400 characters")

const TEXT = z.object({ vi: z.string().min(1).max(2000), en: z.string().min(1).max(2000) })

const CHAOS = z
    .record(
        z.string().max(64).regex(/^[A-Z][A-Z0-9_]{0,63}$/u),
        z.union([z.string().max(256), z.number(), z.boolean()]),
    )
    .refine((entries) => Object.keys(entries).length <= 32)

const SERVICE = z.object({
    id: SLUG,
    port: z.number().int().min(1).max(65535),
    db: SLUG.optional(),
    uses: z.array(SLUG).max(32).optional(),
    role: z.string().min(1).max(500),
})

const DEP = z.object({ id: SLUG, image: z.string().min(1).max(200), role: z.string().min(1).max(500) })

const TEST = z.object({
    command: COMMAND,
    cases: COMMAND.refine((command) => command.includes("{ids}"), "a cases command that contains {ids}"),
    report: LAB_PATH,
    timeoutMs: z.number().int().positive().max(3_600_000),
    install: COMMAND.optional(),
})

const HAPPY = z.object({
    id: SLUG,
    title: TEXT,
    chaos: CHAOS.nullish(),
    invariants: z.array(SLUG).min(1).max(64),
    ref: GIT_REF.optional(),
})

const HINT = z.union([
    z
        .string()
        .min(1)
        .max(2000)
        .transform((vi) => ({ vi })),
    z.object({ vi: z.string().min(1).max(2000), en: z.string().min(1).max(2000).optional() }),
])

const CASE_MCP = z.object({
    explain: z.array(z.string().min(1).max(200)).max(64).default([]),
    inspect: z.array(SLUG).max(32).default([]),
})

const UNHAPPY = z.object({
    id: SLUG,
    title: TEXT,
    chaos: CHAOS.nullish(),
    invariants: z.array(SLUG).min(1).max(64),
    ref: GIT_REF,
    teaches: z.string().min(1).max(2000),
    hints: z.array(HINT).length(3),
    mcp: CASE_MCP.default({ explain: [], inspect: [] }),
})

const LADDER = z.object({ base: GIT_REF, refs: z.array(GIT_REF).min(1).max(128), main: GIT_REF })

const GRADER = z.object({
    file: LAB_PATH,
    command: COMMAND,
    report: LAB_PATH.optional(),
    matrix: z.object({ steps: z.array(SLUG).min(1).max(64), faults: z.array(SLUG).min(1).max(64) }),
})

const INSPECT = z.object({
    id: SLUG,
    url: z
        .string()
        .max(500)
        .refine(
            (url) =>
                /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?(?:\/[^\s]*)?$/u.test(
                    url.replaceAll(/\{[A-Za-z][A-Za-z0-9]*\}/gu, "x"),
                ),
            "an http url on localhost, 127.0.0.1 or [::1]",
        ),
})

const FRAMEWORK = z
    .record(
        z.string().max(64),
        z.object({
            lab: z.string().min(1).max(200),
            map: z.array(z.object({ from: z.string().min(1).max(300), to: z.string().min(1).max(300) })).max(128),
        }),
    )
    .refine((entries) => Object.keys(entries).length <= 16)

/** The whole lab@2 manifest. */
export const LAB_MANIFEST: z.ZodType<LabManifestData> = z.object({
    schema: z.literal("starci-next-labs/lab@2"),
    lab: SLUG,
    course: SLUG.optional(),
    lessonId: SLUG,
    concept: SLUG,
    requires: z.array(SLUG).max(64).default([]),
    stack: z.object({
        language: z.string().min(1).max(64),
        runtime: z.string().min(1).max(64),
        test: z.string().min(1).max(64),
        services: z.array(SERVICE).min(1).max(32),
        deps: z.array(DEP).max(32).default([]),
    }),
    learnerFile: LAB_PATH,
    graderOnly: z.array(LAB_PATH).max(128).optional(),
    test: TEST,
    happy: z.array(HAPPY).max(64).default([]),
    unhappy: z.array(UNHAPPY).min(1).max(64),
    ladder: LADDER,
    grader: GRADER,
    mcp: z.object({ inspect: z.array(INSPECT).max(32).default([]) }).default({ inspect: [] }),
    framework: FRAMEWORK.optional(),
})

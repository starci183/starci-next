import { z } from "zod"

/** The schema id a lab@2 manifest declares; any other value is not this format. */
export const LAB_MANIFEST_SCHEMA_ID: string = "starci-next-labs/lab@2"

/** The file name of the manifest at the lab root. */
export const LAB_MANIFEST_FILE: string = "starci-lab.yaml"

/** Localized Vietnamese/English text pair. */
export interface LabManifestText {
    readonly vi: string
    readonly en: string
}

/** Chaos switch map for a lab case. */
export type LabManifestChaos = Record<string, string | number | boolean>

/** One service declared in `stack.services`. */
export interface LabManifestService {
    readonly id: string
    readonly port: number
    readonly db?: string | undefined
    readonly uses?: ReadonlyArray<string> | undefined
    readonly role: string
}

/** One backing dependency declared in `stack.deps`. */
export interface LabManifestDep {
    readonly id: string
    readonly image: string
    readonly role: string
}

/** Test runner declaration of a lab@2 manifest. */
export interface LabManifestTest {
    readonly command: string
    readonly cases: string
    readonly report: string
    readonly timeoutMs: number
    readonly install?: string | undefined
}

/** Happy case declaration. */
export interface LabManifestHappyCase {
    readonly id: string
    readonly title: LabManifestText
    readonly chaos?: LabManifestChaos | null | undefined
    readonly invariants: ReadonlyArray<string>
    readonly ref?: string | undefined
}

/** One hint level. */
export interface LabManifestHint {
    readonly vi: string
    readonly en?: string | undefined
}

/** MCP assistant guidance for an unhappy case. */
export interface LabManifestCaseMcp {
    readonly explain: ReadonlyArray<string>
    readonly inspect: ReadonlyArray<string>
}

/** Unhappy case declaration. */
export interface LabManifestUnhappyCase {
    readonly id: string
    readonly title: LabManifestText
    readonly chaos?: LabManifestChaos | null | undefined
    readonly invariants: ReadonlyArray<string>
    readonly ref: string
    readonly teaches: string
    readonly hints: ReadonlyArray<LabManifestHint>
    readonly mcp: LabManifestCaseMcp
}

/** Reference fix ladder declaration. */
export interface LabManifestLadder {
    readonly base: string
    readonly refs: ReadonlyArray<string>
    readonly main: string
}

/** Hidden grader matrix. */
export interface LabManifestGraderMatrix {
    readonly steps: ReadonlyArray<string>
    readonly faults: ReadonlyArray<string>
}

/** Hidden grader declaration. */
export interface LabManifestGrader {
    readonly file: string
    readonly command: string
    readonly report?: string | undefined
    readonly matrix: LabManifestGraderMatrix
}

/** Read-only loopback inspect view. */
export interface LabManifestInspectView {
    readonly id: string
    readonly url: string
}

/** One framework mapping entry. */
export interface LabManifestFrameworkMapEntry {
    readonly from: string
    readonly to: string
}

/** Framework variant entry. */
export interface LabManifestFrameworkEntry {
    readonly lab: string
    readonly map: ReadonlyArray<LabManifestFrameworkMapEntry>
}

/** Stack section of a lab@2 manifest. */
export interface LabManifestStack {
    readonly language: string
    readonly runtime: string
    readonly test: string
    readonly services: ReadonlyArray<LabManifestService>
    readonly deps: ReadonlyArray<LabManifestDep>
}

/** MCP section of a lab@2 manifest. */
export interface LabManifestMcp {
    readonly inspect: ReadonlyArray<LabManifestInspectView>
}

/** Parsed lab@2 manifest shape. */
export interface LabManifestData {
    readonly schema: "starci-next-labs/lab@2"
    readonly lab: string
    readonly course?: string | undefined
    readonly lessonId: string
    readonly concept: string
    readonly requires: ReadonlyArray<string>
    readonly stack: LabManifestStack
    readonly learnerFile: string
    readonly graderOnly?: ReadonlyArray<string> | undefined
    readonly test: LabManifestTest
    readonly happy: ReadonlyArray<LabManifestHappyCase>
    readonly unhappy: ReadonlyArray<LabManifestUnhappyCase>
    readonly ladder: LabManifestLadder
    readonly grader: LabManifestGrader
    readonly mcp: LabManifestMcp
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

import { Test } from "@nestjs/testing"
import { commitOf } from "./relay-harness-manifest.policy"
import {
    lessonBugsPathOf,
    lessonIdOfTask,
    lessonManifestOf,
    lessonSourcePathOf,
    tierBelow,
    type LessonSourceLink,
} from "./relay-lesson-manifest.policy"
import type { RelayLessonEssentialSpec, RelayLessonScenarioSpec } from "./relay-lesson.port"

const SHA40 = "a".repeat(40)
const LINK: LessonSourceLink = { url: "/api/relay/lessons/idem/source.tgz", sha256: "f".repeat(64), commit: SHA40 }
const BUGS_LINK: LessonSourceLink = {
    url: "/api/relay/lessons/idem/bugs.tgz",
    sha256: "e".repeat(64),
    commit: "v1-label",
}

const SCENARIO: RelayLessonScenarioSpec = {
    id: "retry",
    title: "Retry storm",
    command: "npm test",
    fault: "duplicate charge",
    guards: [
        { name: "dedupe", env: "DEDUPE" },
        { name: "lock", env: "LOCK", off: "0" },
    ],
}

const essentialOf = (overrides: Partial<RelayLessonEssentialSpec> = {}): RelayLessonEssentialSpec => ({
    opener: [],
    invariants: [{ id: "once", text: "charged once" }],
    hiddenInvariants: [{ id: "ordered", text: "in order" }],
    scenarios: [SCENARIO],
    challenges: [
        {
            id: "easy-1",
            level: "easy",
            rubric: [],
            hidden: [
                {
                    id: "h1",
                    title: "Hidden one",
                    command: "npm run hidden",
                    files: [{ path: "t/h1.ts", content: "ok" }, { path: "t/empty.ts" }],
                },
            ],
        },
        { id: "medium-1", level: "medium", rubric: [] },
    ],
    bugs: {
        tests: [
            { id: "b1", title: "Bug one", command: "npm run b1", isFinal: false, pass: "p", fail: "f", hints: [] },
            { id: "b2", title: "Final bug", command: "npm run b2", isFinal: true, pass: "p", fail: "f", hints: [] },
        ],
    },
    ...overrides,
})

const always = (): boolean => true

const POLICY: unique symbol = Symbol("spec.relay-lesson-manifest-policy")
const policy = { lessonBugsPathOf, lessonIdOfTask, lessonManifestOf, lessonSourcePathOf, tierBelow }

const build = async (): Promise<typeof policy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policy }],
    }).compile()
    return moduleRef.get(POLICY)
}

describe("relay lesson manifest paths", () => {
    it("points the source and bug tarballs at the relay lesson routes", async () => {
        const subject = await build()

        expect(subject.lessonSourcePathOf("idem")).toBe("/api/relay/lessons/idem/source.tgz")
        expect(subject.lessonBugsPathOf("idem")).toBe("/api/relay/lessons/idem/bugs.tgz")
    })
})

describe("lessonIdOfTask", () => {
    it("reads the slug of a lesson task id", async () => {
        const subject = await build()

        expect(subject.lessonIdOfTask("lesson:idem-key-2")).toBe("idem-key-2")
    })

    it("is null for another task or a slug outside the allowed characters", async () => {
        const subject = await build()

        expect(subject.lessonIdOfTask("project:idem")).toBeNull()
        expect(subject.lessonIdOfTask("lesson:Bad_Slug")).toBeNull()
        expect(subject.lessonIdOfTask("lesson:")).toBeNull()
    })
})

describe("tierBelow", () => {
    it("names the tier under a tier", async () => {
        const subject = await build()

        expect(subject.tierBelow("medium")).toBe("easy")
        expect(subject.tierBelow("insane")).toBe("hard")
    })

    it("is null for the first tier and an unknown tier", async () => {
        const subject = await build()

        expect(subject.tierBelow("easy")).toBeNull()
        expect(subject.tierBelow("legendary")).toBeNull()
    })
})

describe("lessonManifestOf base section", () => {
    it("is not runnable without a source tarball or without scenarios", async () => {
        const subject = await build()

        expect(subject.lessonManifestOf("idem", essentialOf(), {}, always, null)).toEqual({ kind: "not-runnable" })
        expect(subject.lessonManifestOf("idem", essentialOf({ scenarios: [] }), {}, always, LINK)).toEqual({
            kind: "not-runnable",
        })
    })

    it("is not runnable for an unknown scenario", async () => {
        const subject = await build()

        expect(subject.lessonManifestOf("idem", essentialOf(), { scenario: "nope" }, always, LINK)).toEqual({
            kind: "not-runnable",
        })
    })

    it("fills the repository-root defaults and merges visible and hidden invariants", async () => {
        const subject = await build()

        const result = subject.lessonManifestOf("idem", essentialOf(), { scenario: "retry" }, always, LINK)

        expect(result).toEqual({
            kind: "section",
            lesson: {
                lessonId: "idem",
                source: LINK,
                dir: ".",
                compose: ".docker",
                project: "idem",
                invariants: { once: "charged once", ordered: "in order" },
                scenarios: [
                    {
                        id: "retry",
                        title: "Retry storm",
                        brief: "duplicate charge",
                        concepts: [],
                        command: "npm test",
                        cwd: ".",
                        report: "reports/junit.xml",
                        timeoutMs: 300_000,
                        guards: [
                            { name: "dedupe", env: "DEDUPE", off: "off" },
                            { name: "lock", env: "LOCK", off: "0" },
                        ],
                    },
                ],
            },
        })
    })
})

describe("lessonManifestOf folders", () => {
    it("uses the lesson folder, compose and project, and the scenario's own run settings", async () => {
        const subject = await build()

        const essential = essentialOf({
            source: { dir: "app", compose: "infra", project: "proj" },
            hiddenInvariants: undefined,
            scenarios: [
                {
                    ...SCENARIO,
                    brief: "Read me",
                    concepts: ["idempotency"],
                    cwd: "app/api",
                    report: "out.xml",
                    timeoutMs: 5,
                },
            ],
        })

        const result = subject.lessonManifestOf("idem", essential, {}, always, { ...LINK, commit: "v12-content" })

        expect(result.kind).toBe("section")
        if (result.kind !== "section") return
        expect(result.lesson.source.commit).toBe(commitOf("v12-content"))
        expect(result.lesson).toEqual(
            expect.objectContaining({
                dir: "app",
                compose: "infra",
                project: "proj",
                invariants: { once: "charged once" },
            }),
        )
        expect(result.lesson.scenarios[0]).toEqual(
            expect.objectContaining({
                brief: "Read me",
                concepts: ["idempotency"],
                cwd: "app/api",
                report: "out.xml",
                timeoutMs: 5,
            }),
        )
    })

    it("puts the default report under a scenario folder", async () => {
        const subject = await build()

        const result = subject.lessonManifestOf("idem", essentialOf({ source: { dir: "app" } }), {}, always, LINK)

        expect(result.kind === "section" ? result.lesson.scenarios[0]?.report : null).toBe("app/reports/junit.xml")
        expect(result.kind === "section" ? result.lesson.compose : null).toBe("app/.docker")
    })
})

describe("lessonManifestOf challenge", () => {
    it("adds the unlocked tier's hidden scenarios with their sources in base64", async () => {
        const subject = await build()

        const isUnlocked = jest.fn(() => true)

        const result = subject.lessonManifestOf("idem", essentialOf(), { challenge: "easy" }, isUnlocked, LINK)

        expect(isUnlocked).toHaveBeenCalledWith("easy")
        expect(result.kind === "section" ? result.lesson.challenge : null).toEqual({
            tier: "easy",
            scenarios: [
                {
                    id: "h1",
                    title: "Hidden one",
                    brief: "Hidden one",
                    concepts: [],
                    command: "npm run hidden",
                    cwd: ".",
                    report: "reports/junit.xml",
                    timeoutMs: 300_000,
                    guards: [],
                    files: [
                        { path: "t/h1.ts", contentBase64: Buffer.from("ok", "utf8").toString("base64") },
                        { path: "t/empty.ts", contentBase64: "" },
                    ],
                },
            ],
        })
    })

    it("is locked while the tier below is not green", async () => {
        const subject = await build()

        expect(subject.lessonManifestOf("idem", essentialOf(), { challenge: "easy" }, () => false, LINK)).toEqual({
            kind: "locked",
        })
    })

    it("is not runnable for an unknown tier or a tier without hidden scenarios", async () => {
        const subject = await build()

        expect(subject.lessonManifestOf("idem", essentialOf(), { challenge: "hard" }, always, LINK)).toEqual({
            kind: "not-runnable",
        })
        expect(subject.lessonManifestOf("idem", essentialOf(), { challenge: "medium" }, always, LINK)).toEqual({
            kind: "not-runnable",
        })
    })
})

describe("lessonManifestOf bug pack", () => {
    it("is not runnable without a bug pack, without bug tests or without its tarball", async () => {
        const subject = await build()

        const ask = { bugs: true }
        expect(
            subject.lessonManifestOf("idem", essentialOf({ bugs: null }), ask, always, LINK, {
                link: BUGS_LINK,
                isFinalOpen: false,
            }),
        ).toEqual({
            kind: "not-runnable",
        })
        expect(
            subject.lessonManifestOf("idem", essentialOf({ bugs: { tests: [] } }), ask, always, LINK, {
                link: BUGS_LINK,
                isFinalOpen: false,
            }),
        ).toEqual({
            kind: "not-runnable",
        })
        expect(subject.lessonManifestOf("idem", essentialOf(), ask, always, LINK)).toEqual({ kind: "not-runnable" })
    })

    it("signs the bug tarball at a pinned commit and holds the final test back until it opens", async () => {
        const subject = await build()

        const result = subject.lessonManifestOf("idem", essentialOf(), { bugs: true }, always, LINK, {
            link: BUGS_LINK,
            isFinalOpen: false,
        })

        expect(result.kind).toBe("section")
        if (result.kind !== "section") return
        expect(result.lesson.bugs?.source).toEqual({ ...BUGS_LINK, commit: commitOf("v1-label") })
        expect(result.lesson.bugs?.tests.map((test) => test.id)).toEqual(["b1"])
        expect(result.lesson.bugs?.tests[0]).toEqual(expect.objectContaining({ brief: "Bug one", guards: [] }))
    })

    it("includes the final test once every other test passed", async () => {
        const subject = await build()

        const result = subject.lessonManifestOf("idem", essentialOf(), { bugs: true }, always, LINK, {
            link: BUGS_LINK,
            isFinalOpen: true,
        })

        expect(result.kind === "section" ? result.lesson.bugs?.tests.map((test) => test.id) : null).toEqual([
            "b1",
            "b2",
        ])
    })
})

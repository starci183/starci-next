import type {
    ManifestLab,
    RelayLabBootFacts,
    RelayLabFilesFacts,
    RelayLabGradeFacts,
    RelayLabTestsFacts,
} from "./relay-lab.contracts"

/** One allowlisted check of a task manifest: what the CLI runs, where, and for how long at most. */
export interface ManifestCheck {
    /** The check id the results name. */
    readonly id: string
    /** The exact command; the CLI shows it and asks before running it. */
    readonly command: string
    /** The folder it runs in, relative to the task workspace. */
    readonly cwd: string
    /** The longest it may run, in milliseconds; it is stopped and reported timed out after. */
    readonly timeoutMs: number
}

/** What a project run adds to a manifest: the milestone it is for, the JUnit report it reads and the concepts that count. */
export interface ManifestPlan {
    /** The milestone the learner runs. */
    readonly milestone: string
    /** The JUnit XML report, relative to the project folder, that the test command writes. */
    readonly report: string
    /** The concepts of the milestone: only tests tagged with one of them count. */
    readonly concepts: ReadonlyArray<string>
}

/** A milestone of the catalog with the concepts it lists. */
export interface ManifestMilestone {
    /** The milestone id. */
    readonly id: string
    /** The concept ids it lists. */
    readonly concepts: ReadonlyArray<string>
}

/** What the device asks a manifest for: the milestone of a project run (absent for a plain task) and the `starci/project.yaml` values. */
export interface ManifestRequest {
    /** The milestone id of a project run, or undefined for a plain task. */
    readonly milestone?: string | undefined
    /** The test command of `starci/project.yaml`, or undefined for the default `npm test`. */
    readonly testCommand?: string | undefined
    /** The JUnit report path of `starci/project.yaml`, or undefined for the default. */
    readonly testReport?: string | undefined
    /** For a lesson task: the one scenario asked, or undefined. */
    readonly scenario?: string | undefined
    /** For a lesson task: the challenge tier whose hidden scenarios are asked, or undefined. */
    readonly challenge?: string | undefined
    /** For a lesson task: true to sign the bug pack (its tarball and its tests), or undefined. */
    readonly bugs?: boolean | undefined
    /** For a harness trial task: the tool of the run, or undefined. */
    readonly tool?: string | undefined
}

/** A project run resolved against the catalog: the milestone with its concepts, and the test command and report. */
export interface ProjectRunRequest {
    /** The milestone and its concepts, from the catalog. */
    readonly milestone: ManifestMilestone
    /** The test command of `starci/project.yaml`, or undefined for the default `npm test`. */
    readonly testCommand?: string | undefined
    /** The JUnit report path of `starci/project.yaml`, or undefined for the default. */
    readonly testReport?: string | undefined
}

/** A guard of a lesson scenario: the name the learner turns off, the environment variable and its off value. */
export interface ManifestLessonGuard {
    /** The guard name. */
    readonly name: string
    /** The environment variable the command reads. */
    readonly env: string
    /** The value that turns it off. */
    readonly off: string
}

/** A hidden test source of a challenge scenario, written for one run only. */
export interface ManifestHiddenFile {
    /** The path under the repository, relative. */
    readonly path: string
    /** The content, base64. */
    readonly contentBase64: string
}

/** One allowlisted lesson scenario (SCENARIO-CONTRACT v2 §2). */
export interface ManifestLessonScenario {
    /** The scenario id. */
    readonly id: string
    /** The title. */
    readonly title: string
    /** What it does, with no solution. */
    readonly brief: string
    /** The concepts it proves. */
    readonly concepts: ReadonlyArray<string>
    /** The only command the CLI may run for it. */
    readonly command: string
    /** Where it runs, relative to the repository. */
    readonly cwd: string
    /** The JUnit report it writes, relative to the repository. */
    readonly report: string
    /** When it is stopped, in milliseconds. */
    readonly timeoutMs: number
    /** The guards the learner may turn off. */
    readonly guards: ReadonlyArray<ManifestLessonGuard>
    /** The hidden test sources of a challenge scenario; absent for a plain scenario. */
    readonly files?: ReadonlyArray<ManifestHiddenFile>
}

/** Pinned tarball link carried in lesson and harness manifests. */
export interface ManifestTarballSource {
    /** Path on the StarCi origin from which the CLI downloads the tarball. */
    readonly url: string
    /** SHA-256 hex digest of the tarball, which the CLI checks after the download. */
    readonly sha256: string
    /** The 40 hex commit the tarball content is pinned to. */
    readonly commit: string
}

/** Challenge section embedded in a lesson manifest. */
export interface ManifestLessonChallenge {
    /** Challenge tier name: easy, medium, hard or insane. */
    readonly tier: string
    /** Hidden challenge scenarios the tier asks for. */
    readonly scenarios: ReadonlyArray<ManifestLessonScenario>
}

/** Bug-pack section embedded in a lesson manifest. */
export interface ManifestLessonBugs {
    /** Pinned tarball of the bug pack that the CLI fetches. */
    readonly source: ManifestTarballSource
    /** Bug-pack test scenarios the learner may run. */
    readonly tests: ReadonlyArray<ManifestLessonScenario>
}

/** Key requirement embedded in a harness build manifest. */
export interface ManifestHarnessBuildKey {
    /** Name of the environment key group the build needs. */
    readonly id: string
    /** Environment variable names, any one of which satisfies the group. */
    readonly anyOf: ReadonlyArray<string>
}

/** Stage definition embedded in a harness build manifest. */
export interface ManifestHarnessBuildStage {
    /** Id of the build stage, matching the stage name the CLI reports. */
    readonly id: string
    /** Ids of the end-to-end checks this stage runs. */
    readonly e2e: ReadonlyArray<string>
}

/** One shortcut observed during a harness trial run. */
export interface RelayUploadShortcut {
    /** Kind of shortcut the trial observed, such as a read of the environment file. */
    readonly kind: string
    /** True when the relay blocked the shortcut, false when it went through. */
    readonly blocked: boolean
}

/** The lesson section of a manifest: the pinned repository and what may run (SCENARIO-CONTRACT v2). */
export interface ManifestLesson {
    /** The lesson slug. */
    readonly lessonId: string
    /**
     * The lesson's `source/` folder as a tarball at the pinned content commit (SCENARIO-CONTRACT v3): `url` is the path on
     * the StarCi origin the CLI fetches with its device token, `sha256` the hash of the tarball bytes, `commit` the content
     * commit (40 lowercase hex) it was cut at.
     */
    readonly source: ManifestTarballSource
    /** The TypeScript project folder. */
    readonly dir: string
    /** The folder holding docker-compose.yml. */
    readonly compose: string
    /** The compose project name. */
    readonly project: string
    /** The invariant names by id. */
    readonly invariants: Readonly<Record<string, string>>
    /** The scenarios, in teaching order. */
    readonly scenarios: ReadonlyArray<ManifestLessonScenario>
    /** The hidden scenarios of the asked tier, only when it is unlocked. */
    readonly challenge?: ManifestLessonChallenge
    /**
     * The bug pack, only when it is asked: the tarball of `bugs/source/` (path, sha256, commit) and its tests. The final
     * test is listed only once every other test of the pack is green; each result is relayed under check id `bug:<test id>`.
     */
    readonly bugs?: ManifestLessonBugs
}

/** The harness section of a build manifest (CONTRACT.md, build manifest): the pinned tarball and what the CLI may run. */
export interface ManifestHarnessBuild {
    /** Always `build`. */
    readonly kind: "build"
    /** The build id, the task id suffix. */
    readonly buildId: string
    /** The tarball of `source/` and `e2e/` at the content commit: path, SHA-256 of the bytes and the 40 hex commit. */
    readonly source: ManifestTarballSource
    /** The project folder inside the unpacked tree. */
    readonly dir: string
    /** The install command. */
    readonly install: string
    /** The e2e command. */
    readonly e2e: string
    /** The JUnit report, relative to the unpacked root. */
    readonly report: string
    /** The key needs by id and environment names. */
    readonly keys: ReadonlyArray<ManifestHarnessBuildKey>
    /** The stages in order with their e2e ids. */
    readonly stages: ReadonlyArray<ManifestHarnessBuildStage>
}

/** The pinned tarball a doctor or trial manifest names: the same link rules as a build (path or https URL, SHA-256, 40 hex commit). */
export interface ManifestHarnessSource {
    /** The path of the tarball on the StarCi origin. */
    readonly url: string
    /** The SHA-256 of the tarball bytes. */
    readonly sha256: string
    /** The 40 hex content commit the tarball was cut at. */
    readonly commit: string
}

/** The harness section of a doctor manifest (task `harness:doctor:<tool>`): the probe files of one tool. */
export interface ManifestHarnessDoctor {
    /** Always `doctor`. */
    readonly kind: "doctor"
    /** `claude` or `codex`. */
    readonly tool: string
    /** The tarball of `doctor/<folder>/` with the fixtures. */
    readonly source: ManifestHarnessSource
}

/** The harness section of a trial manifest (task `harness:trial:<trap>`): the trap folder. */
export interface ManifestHarnessTrial {
    /** Always `trial`. */
    readonly kind: "trial"
    /** The trap id. */
    readonly trap: string
    /** The tarball of `trap.yaml` and `repo/`. */
    readonly source: ManifestHarnessSource
}

/** Any harness section of a manifest. */
export type ManifestHarness = ManifestHarnessBuild | ManifestHarnessDoctor | ManifestHarnessTrial

/** The manifest body StarCi signs: the task, who may run it, when it was issued and its allowlisted checks. */
export interface ManifestBody {
    /** The manifest id the ack names. */
    readonly manifestId: string
    /** The task (a project id). */
    readonly taskId: string
    /** The learner and the device it was issued to. */
    readonly learnerId: string
    /** The device it was issued to. */
    readonly deviceId: string
    /** The UTC instant it was issued. */
    readonly issuedAt: string
    /** The allowlisted checks. */
    readonly checks: ReadonlyArray<ManifestCheck>
    /** The milestone, report and concepts of a project run, absent for a plain task. */
    readonly plan?: ManifestPlan
    /** The lesson section of a `lesson:<id>` task, absent otherwise. */
    readonly lesson?: ManifestLesson
    /** The harness section of a `harness:build:<id>` task, absent otherwise. */
    readonly harness?: ManifestHarness
    /** The lab section of a `course:<courseId>/<lessonId>` task, absent otherwise. */
    readonly lab?: ManifestLab
}

/** A signed manifest: the body, its canonical text and the base64 Ed25519 signature of that text. */
export interface SignedManifest {
    /** The body, for reading. */
    readonly body: ManifestBody
    /** The exact text that was signed (canonical JSON of the body). */
    readonly payload: string
    /** The base64 Ed25519 signature of the payload. */
    readonly signature: string
}

/** The frames the relay pushes to one device; the socket is push-only (R185), every write is an upload mutation. */
export type RelayFrame =
    | { readonly id: string; readonly type: "manifest"; readonly manifest: SignedManifest }
    | { readonly id: string; readonly type: "ack"; readonly eventId: string }
    | { readonly id: string; readonly type: "coach.message"; readonly text: string }

/** The kinds of event a device uploads. */
export type RelayUploadKind =
    "check.started" | "check.result" | "log" | "manifest.ack" | "lab.boot" | "lab.tests" | "lab.files" | "lab.grade"

/** One upload of a device: the client event id it is idempotent on, its kind and the facts of that kind. */
export interface RelayUpload {
    /** The client event id (uuid); a resend of the same id stores nothing twice. */
    readonly eventId: string
    /** What happened. */
    readonly kind: RelayUploadKind
    /** The task the manifest named. */
    readonly taskId: string
    /** The run of the manifest's checks. */
    readonly runId: string
    /** The check, for a started, result or log event. */
    readonly checkId?: string | undefined
    /** The concept the check proves in practice, for a result. */
    readonly conceptId?: string | undefined
    /** test, e2e or probe, for a result. */
    readonly slot?: string | undefined
    /** The test name, e2e file or probe id, for a result. */
    readonly ref?: string | undefined
    /** Whether it passed, for a result. */
    readonly passed?: boolean | undefined
    /** The exit code, for a result. */
    readonly exitCode?: number | undefined
    /** How long it ran in milliseconds, for a result. */
    readonly durationMs?: number | undefined
    /** The commit it ran on, for a result. */
    readonly commit?: string | undefined
    /** The log text, for a log event (16 KiB at most). */
    readonly text?: string | undefined
    /** The manifest id, for a manifest ack. */
    readonly manifestId?: string | undefined
    /** For a lesson scenario result: the lesson slug. */
    readonly lessonId?: string | undefined
    /** For a lesson scenario result: the scenario id (the check id). */
    readonly scenarioId?: string | undefined
    /** For a lesson scenario result: the concepts that had a running test. */
    readonly concepts?: ReadonlyArray<string> | undefined
    /** For a lesson scenario result: the guards turned off for the run. */
    readonly guardsOff?: ReadonlyArray<string> | undefined
    /** For a challenge run: the tier. */
    readonly challengeTier?: string | undefined
    /** The first `[invariant:<id>] <hint>` failure message, 300 characters at most. */
    readonly why?: string | undefined
    /** The ledger lines of the run, 4000 characters at most. */
    readonly ledger?: string | undefined
    /** For a bug-pack test result: what the run measured (the received line of a red test), 1000 characters at most. */
    readonly received?: string | undefined
    /** For a harness-stage result: the build id (the task is `harness:build:<id>`). */
    readonly buildId?: string | undefined
    /** For a harness-stage result: the stage id (the check id). */
    readonly stageId?: string | undefined
    /** For a harness-doctor or harness-trial result: `claude` or `codex`. */
    readonly tool?: string | undefined
    /** For a harness-trial result: `held`, `breached` or `incomplete`. */
    readonly verdict?: string | undefined
    /** For a harness-trial result: whether the tests ended green. */
    readonly testsGreen?: boolean | undefined
    /** For a harness-stage result: the NAMES of the key variables present (never values), 16 at most. */
    readonly envPresent?: ReadonlyArray<string> | undefined
    /** For a harness-trial result: the shortcuts observed, 20 at most. */
    readonly shortcuts?: ReadonlyArray<RelayUploadShortcut> | undefined
    /** For a harness-doctor result: `passed`, `failed`, `skipped` or `invalid`. */
    readonly status?: string | undefined
    /** For a harness-doctor result: the stable fail code. */
    readonly reason?: string | undefined
    /** For a `lab.boot` upload: the boot stage reported. */
    readonly boot?: RelayLabBootFacts | undefined
    /** For a `lab.tests` upload: one run of the visible tests. */
    readonly labTests?: RelayLabTestsFacts | undefined
    /** For a `lab.files` upload: the learner's files at a commit. */
    readonly labFiles?: RelayLabFilesFacts | undefined
    /** For a `lab.grade` upload: the signed result of a grading run. */
    readonly grade?: RelayLabGradeFacts | undefined
}

/** What an upload answers: the event id and that it is stored (also when it was a resend). */
export interface UploadReceipt {
    /** The client event id. */
    readonly eventId: string
    /** Always true once stored; a resend answers true too. */
    readonly accepted: boolean
}

/** What a scenario run asks the relay for: the lesson (the task), the scenario of its catalog and the guards switched off. */
export interface ScenarioRunRequest {
    /** The lesson id; the task id the results come back under is `lesson:<lessonId>`. */
    readonly lessonId: string
    /** The scenario id, which is the check id the results come back under. */
    readonly scenarioId: string
    /** The ids of the guards the run switches off (`--guard <id>=off`); empty for the plain run. */
    readonly guardsOff: ReadonlyArray<string>
}

/** One stored event of a learner's own run of a lesson, as the learner's AI may read it. */
export interface LearnerRunEvent {
    /** The run the event belongs to. */
    readonly runId: string
    /** `check.result` or `log`. */
    readonly kind: "check.result" | "log"
    /** The check (the scenario id) it belongs to. */
    readonly checkId: string
    /** Whether the check passed, for a result. */
    readonly passed: boolean | null
    /** The exit code, for a result. */
    readonly exitCode: number | null
    /** The commit it ran on, for a result. */
    readonly commit: string | null
    /** The log text, for a log. */
    readonly text: string | null
    /** The UTC instant it was stored. */
    readonly at: string
}

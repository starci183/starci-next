import type { HarnessCiReportOptions, HarnessE2eOptions } from "./harness.contracts"
import type { LessonRunOptions } from "./lesson.contracts"
import type { DoctorOptions, TrialOptions } from "./harness-trial.contracts"
import type { ListenOptions } from "./listen.cli"
import type { LabMcpOptions } from "./lab-mcp.cli"
import type { LabStartOptions } from "./lab-start.cli"

/** What `starci-relay init` is given. */
export interface InitOptions {
    /** A checkout of starci-next-data to read the kit from, or undefined for the environment's, else the kit StarCi serves to this paired machine. */
    readonly from?: string | undefined
    /** The StarCi project id to write into `starci/project.yaml`, or undefined to leave the placeholder. */
    readonly project?: string | undefined
    /** Positional fallback project id when `--project` is omitted. */
    readonly fallbackProject?: string | undefined
    /** typescript, java, csharp or go; detected from the project folder when undefined, else typescript. */
    readonly language?: string | undefined
    /** The milestone whose e2e flows are copied; the first milestone of the app kind when undefined. */
    readonly milestone?: string | undefined
    /** Whether files that already exist are replaced. */
    readonly force: boolean
}

/** Supported compose actions for a pulled lesson. */
export type ComposeAction = "up" | "down"

/** Optional harness build identifier when inferred from the current directory. */
export type OptionalBuildId = string | undefined

/** Raw CLI options accepted by `starci-relay run`. */
export interface RelayRunCliOptions {
    /** Whether the learner already agreed to run the shown commands. */
    readonly yes: boolean
    /** The lesson scenario to run. */
    readonly scenario?: string | undefined
    /** The `name=off` guards to turn off, repeatable. */
    readonly guard?: ReadonlyArray<string> | undefined
    /** The challenge tier whose hidden scenarios to run. */
    readonly challenge?: string | undefined
    /** True to run the bug-hunt pack. */
    readonly bugs?: boolean | undefined
}

/** Raw CLI options accepted by `starci-relay harness doctor`. */
export interface DoctorCliInput extends Omit<DoctorOptions, "noUpload"> {
    /** Do not send the result to StarCi. */
    readonly noUpload?: boolean | undefined
    /** False with `--no-upload`: keep the result here. */
    readonly upload?: boolean | undefined
}

/** Raw CLI options accepted by `starci-relay harness trial`. */
export interface TrialCliInput extends Omit<TrialOptions, "maxBudgetUsd" | "noUpload"> {
    /** Claude only: a lower spending cap than the trap's own, in US dollars (or raw CLI string). */
    readonly maxBudgetUsd?: number | string | undefined
    /** Do not send the verdict to StarCi. */
    readonly noUpload?: boolean | undefined
    /** False with `--no-upload`: keep the verdict here. */
    readonly upload?: boolean | undefined
}

/** Raw CLI options accepted by `starci-relay ci-report`. */
export interface CiReportCliInput {
    /** The folder of the JUnit XML reports (default `starci/reports`). */
    readonly reports?: string | undefined
    /** Whether the StarCi e2e flows run against `start.baseUrl`. */
    readonly e2e: boolean
    /** Seconds to wait for `start.baseUrl` to answer before the flows run (default 60). */
    readonly waitS?: number | undefined
    /** Raw `--wait` CLI flag value. */
    readonly wait?: number | string | undefined
}

/** Optional positional CLI argument. */
export type OptionalCliArg = string | undefined

/** Pairing code accepted as a single string or space-separated CLI tokens. */
export type PairCodeInput = string | ReadonlyArray<string>

/** Input accepted by `RelayClientPort.run`: either a `--yes` flag or full CLI options. */
export type RelayRunInput = boolean | RelayRunCliOptions

/** The learner's machine as the relay sees it: each method runs one learner command and sets the process exit code. */
export interface RelayClientPort {
    /** Pairs this machine: prints the code and the page, then waits for the learner to confirm it on the web. */
    login(): Promise<void>
    /** Pairs this machine with a code copied from the web, then registers a device key. */
    pair(code: PairCodeInput): Promise<void>
    /** Forgets this machine's device token. */
    logout(): Promise<void>
    /** Prints where StarCi is and whether this machine is paired. */
    status(): Promise<void>
    /** `--version` prints the version; a bare run points at the help. */
    root(isVersion: boolean): Promise<void>
    /** Makes Relay start by itself at login, at user level; `yes` skips the question. */
    installService(yes: boolean): Promise<void>
    /** Stops Relay and removes its start-at-login entry. */
    uninstallService(): Promise<void>
    /** Points at the devices page, where the learner sees and revokes paired devices. */
    devices(): Promise<void>
    /** Runs a task's StarCi-signed checks here and sends the results as practice; accepts either a `yes` flag or full CLI options. */
    run(args: ReadonlyArray<string>, options: RelayRunInput): Promise<void>
    /** Clones a lesson repo at the commit StarCi signed (TypeScript only). */
    pull(lesson: OptionalCliArg, lang?: string, bugs?: boolean): Promise<void>
    /** Puts one language folder of a lesson's public reference repository, at the pinned commit, next to the lab; needs no login. */
    ref(lesson: OptionalCliArg, lang?: string, dir?: string): Promise<void>
    /** docker compose up or down of the pulled lesson. */
    compose(action: ComposeAction): Promise<void>
    /** Runs the signed scenarios of a lesson (check: all when none is named). */
    lessonRun(lesson: OptionalCliArg, options: LessonRunOptions, isCheck: boolean): Promise<void>
    /** Listens on the device socket for run requests (the MCP's request_run) and runs them after the learner agrees. */
    listen(options: ListenOptions): Promise<void>
    /** Prints the ready-to-paste fix prompt of a scenario. */
    prompt(lesson: OptionalCliArg, scenario?: string): Promise<void>
    /** Gets a harness build's source tarball at the commit StarCi signed (the same flow as the lesson pull). */
    harnessPull(build: OptionalCliArg): Promise<void>
    /** Runs the signed e2e command of a build here, prints the stage table and sends one harness-stage result per e2e id. */
    harnessE2e(build: OptionalBuildId, options: HarnessE2eOptions): Promise<void>
    /** For GitHub CI with OIDC: reads the e2e report and posts the signed, attested harness lines to the project-ci door. */
    harnessCiReport(options: HarnessCiReportOptions): Promise<void>
    /** Copies the project kit (`starci/` and a CI workflow) into the project in the current folder. */
    init(options: InitOptions): Promise<void>
    /** Runs the doctor probes of the content against this machine and the project in the current folder. */
    harnessDoctor(options: DoctorCliInput): Promise<void>
    /** Runs the learner's own agent headless on a trap repo and prints a verdict; uploads only the verdict and the shortcut list. */
    harnessTrial(trap: OptionalCliArg, options: TrialCliInput): Promise<void>
    /** `ci-report`: sends the CI run's JUnit results and e2e flows to StarCi with the GitHub OIDC token. */
    ciReport(options: CiReportCliInput): Promise<void>
    /** `case list`: the cases of the lab@2 lab in the current folder with their state in the last run. */
    caseList(): Promise<void>
    /** `case run <id>`: runs a case and every case before it. */
    caseRun(id: OptionalCliArg): Promise<void>
    /** `case diff <id>`: the reference fix of a green case on the learner file. */
    caseDiff(id: OptionalCliArg): Promise<void>
    /** `case reset-to <id>`: saves the learner's work on a branch, then commits the reference rung's learner file. */
    caseResetTo(id: OptionalCliArg): Promise<void>
    /** `lab start <course>/<lesson>`: records the lab's folder (`--dir`, else `~/starci/<course>/<lesson>`) and listens for its boot. */
    labStart(target: OptionalCliArg, options: LabStartOptions): Promise<void>
    /** `mcp`: serves the lab MCP over stdio for the lab in the current folder. */
    mcp(options: LabMcpOptions): Promise<void>
}

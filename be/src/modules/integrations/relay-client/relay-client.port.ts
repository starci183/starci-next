import type { HarnessCiReportOptions, HarnessE2eOptions } from "./harness.contracts"
import type { CiReportOptions } from "./project-ci-report.cli"
import type { LessonRunOptions } from "./lesson.contracts"
import type { DoctorOptions, TrialOptions } from "./harness-trial.contracts"
import type { ListenOptions } from "./listen.cli"
import type { LabMcpOptions } from "./lab-mcp.cli"
import type { LabStartOptions } from "./lab-start.cli"

/** What `starci-relay init` is given. */
export interface InitOptions {
    /** A checkout of starci-next-data to read the kit from, or undefined for the environment's or the relay's. */
    readonly from?: string | undefined
    /** The StarCi project id to write into `starci/project.yaml`, or undefined to leave the placeholder. */
    readonly project?: string | undefined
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

/** The learner's machine as the relay sees it: each method runs one learner command and sets the process exit code. */
export interface RelayClientPort {
    /** Pairs this machine: prints the code and the page, then waits for the learner to confirm it on the web. */
    login(): Promise<void>
    /** Pairs this machine with a code copied from the web, then registers a device key. */
    pair(code: string): Promise<void>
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
    /** Runs a task's StarCi-signed checks here and sends the results as practice; the first argument names the task, `yes` skips the question. */
    run(args: ReadonlyArray<string>, yes: boolean): Promise<void>
    /** Clones a lesson repo at the commit StarCi signed (TypeScript only). */
    pull(lesson: string, lang?: string, bugs?: boolean): Promise<void>
    /** Puts one language folder of a lesson's public reference repository, at the pinned commit, next to the lab; needs no login. */
    ref(lesson: string, lang?: string, dir?: string): Promise<void>
    /** docker compose up or down of the pulled lesson. */
    compose(action: ComposeAction): Promise<void>
    /** Runs the signed scenarios of a lesson (check: all when none is named). */
    lessonRun(lesson: string, options: LessonRunOptions, isCheck: boolean): Promise<void>
    /** Listens on the device socket for run requests (the MCP's request_run) and runs them after the learner agrees. */
    listen(options: ListenOptions): Promise<void>
    /** Prints the ready-to-paste fix prompt of a scenario. */
    prompt(lesson: string, scenario?: string): Promise<void>
    /** Gets a harness build's source tarball at the commit StarCi signed (the same flow as the lesson pull). */
    harnessPull(build: string): Promise<void>
    /** Runs the signed e2e command of a build here, prints the stage table and sends one harness-stage result per e2e id. */
    harnessE2e(build: OptionalBuildId, options: HarnessE2eOptions): Promise<void>
    /** For GitHub CI with OIDC: reads the e2e report and posts the signed, attested harness lines to the project-ci door. */
    harnessCiReport(options: HarnessCiReportOptions): Promise<void>
    /** Copies the project kit (`starci/` and a CI workflow) into the project in the current folder. */
    init(options: InitOptions): Promise<void>
    /** Runs the doctor probes of the content against this machine and the project in the current folder. */
    harnessDoctor(options: DoctorOptions): Promise<void>
    /** Runs the learner's own agent headless on a trap repo and prints a verdict; uploads only the verdict and the shortcut list. */
    harnessTrial(trap: string, options: TrialOptions): Promise<void>
    /** `ci-report`: sends the CI run's JUnit results and e2e flows to StarCi with the GitHub OIDC token. */
    ciReport(options: CiReportOptions): Promise<void>
    /** `case list`: the cases of the lab@2 lab in the current folder with their state in the last run. */
    caseList(): Promise<void>
    /** `case run <id>`: runs a case and every case before it. */
    caseRun(id: string): Promise<void>
    /** `case diff <id>`: the reference fix of a green case on the learner file. */
    caseDiff(id: string): Promise<void>
    /** `case reset-to <id>`: saves the learner's work on a branch, then commits the reference rung's learner file. */
    caseResetTo(id: string): Promise<void>
    /** `lab start <course>/<lesson>`: records the lab's folder (`--dir`, else `~/starci/<course>/<lesson>`) and listens for its boot. */
    labStart(target: string, options: LabStartOptions): Promise<void>
    /** `mcp`: serves the lab MCP over stdio for the lab in the current folder. */
    mcp(options: LabMcpOptions): Promise<void>
}

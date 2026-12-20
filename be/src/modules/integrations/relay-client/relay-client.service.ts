import { homedir } from "node:os"
import { Injectable } from "@nestjs/common"
import { NodeProcessPort } from "@modules/platform/check-flow-local"
import { InjectClock, type Clock } from "@modules/platform/clock"
import type { HttpClient } from "@modules/platform/http"
import { InjectIds, type Ids } from "@modules/platform/ids"
import { InjectTimer, type Timer } from "@modules/platform/retry"
import { ManifestPolicy } from "./manifest.policy"
import { devicesCommand, loginCommand, logoutCommand, pairCommand, rootCommand, statusCommand } from "./pairing.cli"
import { nodeLabHost } from "./lab-host.adapter"
import { RELAY_VERSION } from "./relay-version.config"
import { installServiceCommand, isServiceInstalled, uninstallServiceCommand } from "./service.cli"
import { nodeServiceHost } from "./service-host.adapter"
import type { ServiceHost } from "./service.policy"
import {
    InjectRelayClientHttp,
    InjectRelayClientOptions,
    InjectRelayCorrelation,
    InjectRelayTerminal,
} from "./relay-client.decorators"
import type { CliIo, DownloadResult, FetchAnswer, FetchInit, TerminalPort } from "./relay-client.contracts"
import type { RelayClientModuleOptions } from "./relay-client.options"
import type {
    CiReportCliInput,
    DoctorCliInput,
    InitOptions,
    RelayClientPort,
    RelayRunCliOptions,
    TrialCliInput,
} from "./relay-client.port"
import { ProjectKitService } from "./project-kit.service"
import { runTask } from "./task-run.cli"
import { projectCiReport, type CiReportOptions } from "./project-ci-report.cli"
import { openDeviceSocket } from "./device-socket.client"
import { listenCommand, type ListenOptions } from "./listen.cli"
import { composeLesson, promptLesson, pullLesson, runLesson } from "./lesson.cli"
import { refLesson } from "./lesson-reference.cli"
import type { LessonRunOptions } from "./lesson.contracts"
import type { HarnessCiReportOptions, HarnessE2eOptions } from "./harness.contracts"
import { ciReportBuild, e2eBuild, pullBuild } from "./harness.cli"
import type { DoctorOptions, HarnessIo, TrialOptions } from "./harness-trial.contracts"
import { doctorCommand } from "./harness-doctor.cli"
import { trialCommand } from "./harness-trial.cli"
import { caseDiffCommand, caseListCommand, caseResetToCommand, caseRunCommand } from "./lab-case.cli"
import { mcpCommand, type LabMcpOptions } from "./lab-mcp.cli"
import { labStartCommand, type LabStartOptions } from "./lab-start.cli"

/** How long one call to StarCi may take before it counts as unreachable. */
const REQUEST_TIMEOUT_MS = 30_000

/** How long the lesson tarball may take to download. */
const DOWNLOAD_TIMEOUT_MS = 120_000

@Injectable()
/** The learner commands over this process: the outbound HTTP port, the clock, the timer, the ids, the terminal and the config folder. */
export class RelayClientService implements RelayClientPort {
    private readonly io: CliIo
    private readonly cwd: string
    private readonly serviceHost: ServiceHost

    constructor(
        @InjectRelayClientOptions() options: RelayClientModuleOptions,
        @InjectRelayTerminal() terminal: TerminalPort,
        @InjectClock() clock: Clock,
        @InjectIds() ids: Ids,
        @InjectTimer() timer: Timer,
        @InjectRelayClientHttp() private readonly http: HttpClient,
        @InjectRelayCorrelation() private readonly correlationId: string,
        manifests: ManifestPolicy,
        private readonly kit: ProjectKitService,
    ) {
        this.cwd = options.cwd ?? process.cwd()
        this.serviceHost =
            options.serviceHost ??
            nodeServiceHost(
                options.env,
                async (command) => (await terminal.runCommand(command, this.cwd, 60_000, undefined, true)).exitCode,
            )
        this.io = {
            env: options.env,
            out: (line) => terminal.out(line),
            err: (line) => terminal.err(line),
            hostName: () => terminal.hostName(),
            platform: () => terminal.platform(),
            exit: (code) => terminal.exit(code),
            confirm: (question) => terminal.confirm(question),
            isTty: () => terminal.isTty(),
            listen: (baseUrl, token, handlers) => openDeviceSocket(baseUrl, token, handlers),
            labHost: nodeLabHost(),
            hasEnv: (name) => terminal.hasEnv?.(name) === true,
            ciEnv: (name) => terminal.ciEnv?.(name),
            runCommand: (command, cwd, timeoutMs, env, quiet) =>
                terminal.runCommand(command, cwd, timeoutMs, env, quiet),
            verify: (payload, signature, key) => manifests.verified(payload, signature, key),
            fetch: (url, init) => this.door(url, init),
            download: (url, bearer) => this.fetchBytes(url, bearer),
            sleep: (ms) => new Promise((resolve) => timer.schedule(() => resolve(undefined), ms)),
            now: () => clock.now().getTime(),
            ids: () => ids.next(),
        }
    }

    /** Pairs this machine with the learner's StarCi account. */
    async login(): Promise<void> {
        this.io.exit(await loginCommand(this.io))
    }

    /** Pairs this machine with a code copied from the web, then registers a device key. */
    async pair(code: string | ReadonlyArray<string>): Promise<void> {
        const joined = typeof code === "string" ? code : code.join(" ")
        this.io.exit(await pairCommand(this.io, joined))
    }

    /** Forgets this machine's device token. */
    logout(): Promise<void> {
        this.io.exit(logoutCommand(this.io))
        return Promise.resolve()
    }

    /** Prints where StarCi is and whether this machine is paired. */
    status(): Promise<void> {
        this.io.exit(
            statusCommand(this.io, { version: RELAY_VERSION, isServiceOn: isServiceInstalled(this.serviceHost) }),
        )
        return Promise.resolve()
    }

    /** Prints the version, or the way to the help. */
    root(isVersion: boolean): Promise<void> {
        this.io.exit(rootCommand(this.io, isVersion, RELAY_VERSION))
        return Promise.resolve()
    }

    /** Makes Relay start by itself at login. */
    async installService(yes: boolean): Promise<void> {
        this.io.exit(await installServiceCommand(this.io, this.serviceHost, yes))
    }

    /** Stops Relay and removes its start-at-login entry. */
    async uninstallService(): Promise<void> {
        this.io.exit(await uninstallServiceCommand(this.io, this.serviceHost))
    }

    /** Points at the devices page. */
    devices(): Promise<void> {
        this.io.exit(devicesCommand(this.io))
        return Promise.resolve()
    }

    /** Runs a task's signed checks on this machine and sends the results. */
    async run(args: ReadonlyArray<string>, options: boolean | RelayRunCliOptions): Promise<void> {
        const [taskId = ""] = args
        if (typeof options !== "boolean") {
            if (options.bugs === true) {
                await this.lessonRun(taskId, { guards: options.guard ?? [], yes: options.yes, bugs: true }, false)
                return
            }
            if (options.scenario !== undefined || options.challenge !== undefined) {
                await this.lessonRun(
                    taskId,
                    {
                        scenario: options.scenario,
                        guards: options.guard ?? [],
                        challenge: options.challenge,
                        yes: options.yes,
                    },
                    false,
                )
                return
            }
        }
        const yes = typeof options === "boolean" ? options : options.yes
        this.io.exit(
            this.kit.isProject(this.cwd)
                ? await this.kit.run(this.io, taskId, yes, this.cwd)
                : await runTask(this.io, taskId, yes),
        )
    }

    /** Gets a lesson repo at the signed commit. */
    async pull(lesson: string | undefined, lang: string | undefined, bugs = false): Promise<void> {
        this.io.exit(await pullLesson(this.io, lesson ?? "", lang, this.cwd, bugs === true))
    }

    /** Gets a lesson's reference repository folder at the pinned commit, beside the lab. */
    async ref(lesson: string | undefined, lang: string | undefined, dir: string | undefined): Promise<void> {
        this.io.exit(await refLesson(this.io, lesson ?? "", lang, dir, this.cwd))
    }

    /** Starts or stops the lesson containers. */
    async compose(action: "up" | "down"): Promise<void> {
        this.io.exit(await composeLesson(this.io, action, this.cwd))
    }

    /** Runs (or checks) the signed scenarios of a lesson. */
    async lessonRun(lesson: string | undefined, options: LessonRunOptions, isCheck: boolean): Promise<void> {
        this.io.exit(await runLesson(this.io, lesson ?? "", options, isCheck, this.cwd))
    }

    /** Listens for the run requests StarCi pushes and runs them after the learner agrees. */
    async listen(options: ListenOptions): Promise<void> {
        this.io.exit(await listenCommand(this.io, options, this.cwd))
    }

    /** Prints the fix prompt of a scenario. */
    async prompt(lesson: string | undefined, scenario: string | undefined): Promise<void> {
        this.io.exit(await promptLesson(this.io, lesson ?? "", scenario, this.cwd))
    }

    /** Gets a harness build's source at the signed commit. */
    async harnessPull(build: string | undefined): Promise<void> {
        this.io.exit(await pullBuild(this.io, build ?? "", this.cwd))
    }

    /** Runs the signed e2e command of a build and sends the stage results. */
    async harnessE2e(build: string | undefined, options: HarnessE2eOptions): Promise<void> {
        this.io.exit(await e2eBuild(this.io, build, options, this.cwd))
    }

    /** Posts the harness lines of a CI run to the project-ci door. */
    async harnessCiReport(options: HarnessCiReportOptions): Promise<void> {
        this.io.exit(await ciReportBuild(this.io, options, this.cwd))
    }

    /** Copies the project kit into the project in the current folder. */
    async ciReport(options: CiReportCliInput): Promise<void> {
        const rawWait = options.wait
        const parsedWait =
            typeof rawWait === "string"
                ? Math.min(600, Math.max(0, Number.parseInt(rawWait, 10) || 0))
                : rawWait
        const resolved: CiReportOptions = {
            reports: options.reports ?? "starci/reports",
            e2e: options.e2e,
            waitS: options.waitS ?? parsedWait ?? 60,
        }
        this.io.exit(await projectCiReport(this.io, resolved, this.cwd))
    }

    /** Writes the project kit into the current folder, using the fallback project id when no explicit project is given. */
    init(options: InitOptions): Promise<void> {
        const resolved: InitOptions = {
            ...options,
            project: options.project ?? options.fallbackProject,
        }
        this.io.exit(this.kit.init(this.io, resolved, this.cwd))
        return Promise.resolve()
    }

    /** Runs the doctor probes of the content against this machine and the project in the current folder. */
    async harnessDoctor(options: DoctorCliInput): Promise<void> {
        const resolved: DoctorOptions = {
            tool: options.tool,
            from: options.from,
            yes: options.yes,
            json: options.json,
            noUpload: options.noUpload ?? options.upload === false,
            lang: options.lang,
        }
        this.io.exit(await doctorCommand(this.harnessIo(), resolved, this.cwd))
    }

    /** Runs the learner's own agent on a trap repo and prints the verdict. */
    async harnessTrial(trap: string | undefined, options: TrialCliInput): Promise<void> {
        const rawBudget = options.maxBudgetUsd
        const parsedBudget = typeof rawBudget === "string" ? Number(rawBudget) : rawBudget
        const maxBudgetUsd =
            parsedBudget !== undefined && Number.isFinite(parsedBudget) ? parsedBudget : undefined
        const resolved: TrialOptions = {
            tool: options.tool,
            from: options.from,
            yes: options.yes,
            maxBudgetUsd,
            permissionMode: options.permissionMode,
            noUpload: options.noUpload ?? options.upload === false,
            keep: options.keep,
            lang: options.lang,
        }
        this.io.exit(await trialCommand(this.harnessIo(), trap ?? "", resolved, this.cwd))
    }

    /** Lists the cases of the lab in the current folder. */
    caseList(): Promise<void> {
        this.io.exit(caseListCommand(this.io, this.cwd))
        return Promise.resolve()
    }

    /** Runs a case of the lab in the current folder and every case before it. */
    async caseRun(id: string | undefined): Promise<void> {
        this.io.exit(await caseRunCommand(this.io, this.cwd, id ?? ""))
    }

    /** Shows the reference fix of a green case. */
    async caseDiff(id: string | undefined): Promise<void> {
        this.io.exit(await caseDiffCommand(this.io, this.cwd, id ?? ""))
    }

    /** Saves the learner's work, then commits the reference rung's learner file. */
    async caseResetTo(id: string | undefined): Promise<void> {
        this.io.exit(await caseResetToCommand(this.io, this.cwd, id ?? ""))
    }

    /** Records the lab's folder and listens for its boot. */
    async labStart(target: string | undefined, options: LabStartOptions): Promise<void> {
        this.io.exit(await labStartCommand(this.io, target ?? "", options, this.cwd))
    }

    /** Serves the lab MCP over stdio until the client closes it. */
    async mcp(options: LabMcpOptions): Promise<void> {
        this.io.exit(await mcpCommand(this.io, this.cwd, options, RELAY_VERSION))
    }

    /** The learner CLI's terminal and ports, plus what the harness commands add: processes, the home folder, the agent programs. */
    private harnessIo(): HarnessIo {
        const codexHome = this.io.env.readEnv?.("CODEX_HOME")
        return {
            ...this.io,
            proc: new NodeProcessPort(),
            home: homedir(),
            bins: {
                claude: this.io.env.STARCI_NEXT_CLAUDE_BIN ?? "claude",
                codex: this.io.env.STARCI_NEXT_CODEX_BIN ?? "codex",
            },
            processEnv: codexHome === undefined ? {} : { CODEX_HOME: codexHome },
        }
    }

    /** GETs the bytes behind a signed URL; no answer (refused, timed out, cut) answers status 0 with no bytes. */
    private async fetchBytes(url: string, bearer: string | undefined): Promise<DownloadResult> {
        try {
            const answer = await this.http.request({
                correlationId: this.correlationId,
                method: "GET",
                url,
                headers: bearer === undefined ? {} : { authorization: `Bearer ${bearer}` },
                read: "bytes",
                timeoutMs: DOWNLOAD_TIMEOUT_MS,
            })
            return { status: answer.status, bytes: Buffer.isBuffer(answer.body) ? answer.body : Buffer.alloc(0) }
        } catch (cause) {
            return { status: 0, bytes: Buffer.alloc(0), cause }
        }
    }

    /** Calls a StarCi door through the HTTP port; no answer (refused, timed out, cut) answers status 0 with the cause. */
    private async door(url: string, init: FetchInit): Promise<FetchAnswer> {
        try {
            const answer = await this.http.request({
                correlationId: this.correlationId,
                method: "POST",
                url,
                headers: init.headers,
                bytes: Buffer.from(init.body, "utf8"),
                read: "bytes",
                timeoutMs: REQUEST_TIMEOUT_MS,
            })
            return { status: answer.status, text: Buffer.isBuffer(answer.body) ? answer.body.toString("utf8") : "" }
        } catch (cause) {
            return { status: 0, text: "", cause }
        }
    }
}

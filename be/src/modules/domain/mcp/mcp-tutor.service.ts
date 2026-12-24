import { Injectable, Optional } from "@nestjs/common"
import { AttemptOpenerService } from "@modules/domain/attempt"
import { LessonReadService, type LessonLocale, type LessonView } from "@modules/domain/lesson"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import { InjectMcpOptions } from "./mcp.decorators"
import type { McpOptions } from "./mcp.options"
import type {
    McpConnectInfo,
    McpFile,
    McpFileListing,
    McpInvariant,
    McpLesson,
    McpRun,
    McpRunRequested,
    McpScenario,
    McpSearchResult,
} from "./mcp.contracts"
import type { McpLab } from "./mcp-lab.contracts"
import { McpLabService } from "./mcp-lab.service"
import { lessonChunksOf, lessonDocsOf, lessonOf, type McpEssentialPart } from "./mcp-lesson.policy"
import {
    InjectMcpRelayDevices,
    InjectMcpRelayFeed,
    type McpRelayDevices,
    type McpRelayFeed,
    type McpRelayRunEvent,
} from "./mcp-relay.port"
import { keywordHitsOf, readablePathOf } from "./mcp-source.policy"
import { McpSourceService } from "./mcp-source.service"
import { McpHarnessService } from "./mcp-harness.service"
import { McpVectorService } from "./mcp-vector.service"

/** Optional essential part filter accepted by `McpTutorService.lesson`. */
export type McpLessonPartFilter = McpEssentialPart | null

/** What the `lesson` tool answers: the lab of a lesson that has one, else the lesson of the older store. */
export type McpLessonAnswer = McpLesson | McpLab

/** The most characters of log one run shows: its tail, where the failure is. */
const LOG_TAIL_MAX = 4000
/** The task id the learner CLI uploads a lesson's results under. */
const taskOf = (lessonId: string): string => `lesson:${lessonId}`
/** The command a learner runs for a scenario with guards off, the one the signed manifest carries. */
const scenarioCommandOf = (lessonId: string, scenarioId: string, guardsOff: ReadonlyArray<string>): string => {
    const flags = guardsOff.map((guard) => ` --guard ${guard}=off`).join("")
    return `starci-relay run ${lessonId} --scenario ${scenarioId}${flags}`
}
/** The phase the outline names for a page of a lab. */
const LAB_PHASE = "lab"
/** The most runs `my_runs` answers. */
const RUNS_MAX = 20

/** One section of a lesson as the learner's AI lists it; a locked one keeps its title and drops the body. */
export interface McpSectionOutline {
    /** The 1-based number `lesson://<id>/section/<n>` uses. */
    readonly n: number
    /** The section id. */
    readonly id: string
    /** The phase. */
    readonly phase: string
    /** The title. */
    readonly title: string
    /** True when Premium is needed to read it. */
    readonly locked: boolean
}

/** The outline of a lesson as the learner's AI reads it. */
export interface McpLessonOutline {
    /** The lesson id. */
    readonly id: string
    /** The title. */
    readonly title: string
    /** The description. */
    readonly description: string
    /** The learning outcomes. */
    readonly outcomes: ReadonlyArray<string>
    /** The sections in order, locked ones included without their text. */
    readonly sections: ReadonlyArray<McpSectionOutline>
    /** Whether the learner holds Premium (source, scenarios and runs need it); null for a lab, which its own gate opened (Premium or a free lesson). */
    readonly isPremium: boolean | null
}

/** One unlocked section with its text. */
export interface McpSection extends McpSectionOutline {
    /** The markdown body. */
    readonly body: string
}

@Injectable()
/**
 * What the learner's AI may read and do for one lesson, every call on behalf of one learner. A lesson with a live lab is read through
 * `McpLabService`; its source files are not served (only the relay carries them). Any other lesson's text comes only from
 * `LessonReadService.find`, the same projection and gating the app serves (a locked section has no body; no answer key, expected
 * evidence or option correctness is in it). Source comes only from `McpSourceService`, scenarios and invariants only from its
 * public catalog, runs only from the learner's own relay events, and the one act is a scenario manifest the CLI confirms.
 */
export class McpTutorService {
    constructor(
        private readonly lessons: LessonReadService,
        private readonly source: McpSourceService,
        private readonly vectors: McpVectorService,
        private readonly harness: McpHarnessService,
        private readonly openers: AttemptOpenerService,
        private readonly labs: McpLabService,
        @InjectMcpOptions() private readonly options: McpOptions,
        @Optional() @InjectMcpRelayDevices() private readonly devices?: McpRelayDevices,
        @Optional() @InjectMcpRelayFeed() private readonly feed?: McpRelayFeed,
    ) {}

    /** The endpoint and token limit the connect page shows. */
    connectInfo(): McpConnectInfo {
        return { endpoint: this.options.publicUrl ?? "/mcp", tokenLimit: this.options.tokenLimit }
    }

    /** Async read of the endpoint and token limit for thin CQRS handlers. */
    readConnectInfo(): Promise<McpConnectInfo> {
        return Promise.resolve(this.connectInfo())
    }

    /** The outline of a lesson; a lesson that is not live is not found. */
    async outline(learnerId: string, id: string, locale: LessonLocale): Promise<McpLessonOutline> {
        const lab = await this.labOf(learnerId, id, locale)
        if (lab !== null) {
            return {
                id: lab.id,
                title: lab.title,
                description: lab.description,
                outcomes: lab.outcomes,
                sections: lab.sections.map(({ n, id: sectionId, title }) => ({
                    n,
                    id: sectionId,
                    phase: LAB_PHASE,
                    title,
                    locked: false,
                })),
                isPremium: null,
            }
        }
        const view = await this.view(learnerId, id, locale)
        return {
            id: view.id,
            title: view.title,
            description: view.description,
            outcomes: view.learningOutcomes.map((outcome) => outcome.text),
            sections: view.sections.map((section, index) => ({
                n: index + 1,
                id: section.id,
                phase: section.phase,
                title: section.title,
                locked: section.locked,
            })),
            isPremium: view.isPremium,
        }
    }

    /**
     * The whole lesson as the learner may read it, or one part of it: every readable section in full with its headings, the opener
     * (with the key and the explanations of the questions the learner already solved in the app; a question only picked wrong keeps them), the invariants, the code walk,
     * the scenarios (a hint only after the learner's own red run of that scenario) and the challenge briefs and rubrics. A locked
     * part has no text; asking for it is MCP_PREMIUM_REQUIRED. A lab has no such parts: it is answered whole, whatever `part` says.
     */
    async lesson(
        learnerId: string,
        id: string,
        locale: LessonLocale,
        part: McpLessonPartFilter,
    ): Promise<McpLessonAnswer> {
        const lab = await this.labOf(learnerId, id, locale)
        if (lab !== null) return lab
        const view = await this.view(learnerId, id, locale)
        if (part !== null && view.essential?.lockedParts.includes(part) === true)
            throw new McpError({ code: McpErrorCode.PremiumRequired })
        const showsOpener = part === null || part === "1-essential"
        const showsScenarios = part === null || part === "3-scenarios"
        const answered =
            showsOpener && (view.essential?.opener.length ?? 0) > 0
                ? ((await this.openers.scores({ learnerId, lessonIds: [id] }))[0]?.questions ?? [])
                      // Only a question the learner picked right releases its key: a wrong pick may be picked again in the app.
                      .filter((question) => question.isSolved)
                      .map((question) => question.activityId)
                : []
        const answers =
            answered.length === 0 ? [] : await this.lessons.openerAnswers({ id, locale, activityIds: answered })
        const hasScenarios = showsScenarios && (view.essential?.scenarios.length ?? 0) > 0
        const red = hasScenarios ? await this.redScenariosOf(learnerId, id) : new Set<string>()
        return lessonOf(view, { part, answers, redScenarios: red })
    }

    /** One section by its 1-based number; a locked one is MCP_PREMIUM_REQUIRED, never its text. */
    async section(learnerId: string, id: string, n: number, locale: LessonLocale): Promise<McpSection> {
        const lab = await this.labOf(learnerId, id, locale)
        if (lab !== null) {
            const page = lab.sections[n - 1]
            if (page === undefined) throw new McpError({ code: McpErrorCode.SectionUnknown })
            return { ...page, phase: LAB_PHASE, locked: false }
        }
        const view = await this.view(learnerId, id, locale)
        const section = view.sections[n - 1]
        if (section === undefined || section.locked || section.body === null)
            throw new McpError({ code: McpErrorCode.PremiumRequired })
        return { n, id: section.id, phase: section.phase, title: section.title, locked: false, body: section.body }
    }

    /** Lines of one file of the lesson repository at its pinned commit. */
    async readFile(learnerId: string, id: string, path: string, from?: number, to?: number): Promise<McpFile> {
        await this.requirePart(learnerId, id, "2-source")
        return this.source.read(id, path, from, to)
    }

    /** The readable files of the lesson repository with their sizes, so the AI can browse and then read any of them. */
    async listFiles(learnerId: string, id: string): Promise<McpFileListing> {
        await this.requirePart(learnerId, id, "2-source")
        return this.source.list(id)
    }

    /** A search over the lesson repository: semantic when asked and available, keywords otherwise. */
    async searchCode(learnerId: string, id: string, query: string, semantic: boolean): Promise<McpSearchResult> {
        await this.requirePart(learnerId, id, "2-source")
        if (semantic && this.vectors.isConfigured) {
            const chunks = await this.source.chunks(id)
            const hits = await this.vectors.search(
                { scope: { kind: "code", sourceId: id, locale: "und" }, access: "premium", readable: ["premium"] },
                chunks,
                query,
            )
            if (hits !== null) return { mode: "semantic", fellBack: false, hits }
        }
        return { mode: "keyword", fellBack: semantic, hits: await this.source.keywordSearch(id, query) }
    }

    /** A search over the sections this learner may read now: only unlocked text is ever embedded or scanned. */
    async searchLesson(
        learnerId: string,
        id: string,
        locale: LessonLocale,
        query: string,
        semantic: boolean,
    ): Promise<McpSearchResult> {
        const lab = await this.labOf(learnerId, id, locale)
        if (lab !== null) {
            const pages = lab.sections.map(({ n, title, body }) => ({ path: `section/${n}`, title, text: body }))
            return { mode: "keyword", fellBack: semantic, hits: keywordHitsOf(pages, query) }
        }
        const view = await this.view(learnerId, id, locale)
        const docs = lessonDocsOf(view)
        if (semantic && this.vectors.isConfigured) {
            const chunks = lessonChunksOf(id, docs)
            const hits = await this.vectors.search(
                {
                    scope: { kind: "lesson", sourceId: id, locale },
                    access: view.isPremium ? "premium" : "free",
                    readable: view.isPremium ? ["free", "premium"] : ["free"],
                },
                chunks,
                query,
            )
            if (hits !== null) return { mode: "semantic", fellBack: false, hits }
        }
        return { mode: "keyword", fellBack: semantic, hits: keywordHitsOf(docs, query) }
    }

    /** A search over the harness guides and docs: free to every learner with a token, no entitlement asked. */
    searchHarness(locale: LessonLocale, query: string, semantic: boolean): Promise<McpSearchResult> {
        return this.harness.search(locale, query, semantic)
    }

    /** The public scenarios of the lesson; a hidden scenario is not in the catalog at all. */
    async scenarios(learnerId: string, id: string): Promise<ReadonlyArray<McpScenario>> {
        if (await this.labs.has(id)) return this.labs.scenarios(learnerId, id)
        await this.requirePart(learnerId, id, "3-scenarios")
        return (await this.source.catalog(id)).scenarios
    }

    /** The invariants this learner has revealed: open ones, and those whose scenario they have run. */
    async invariants(learnerId: string, id: string): Promise<ReadonlyArray<McpInvariant>> {
        if (await this.labs.has(id)) return this.labs.invariants(learnerId, id)
        await this.requirePart(learnerId, id, "3-scenarios")
        const catalog = await this.source.catalog(id)
        const ran = new Set(
            (this.feed === undefined ? [] : await this.feed.runEvents(learnerId, taskOf(id)))
                .filter((event) => event.kind === "check.result")
                .map((event) => event.checkId),
        )
        return catalog.invariants
            .filter((invariant) => invariant.revealedBy === null || ran.has(invariant.revealedBy))
            .map(({ id: invariantId, name, statement, where }) => ({
                id: invariantId,
                name,
                statement,
                where: where !== null && readablePathOf(where.split(":")[0] ?? "") !== null ? where : null,
            }))
    }

    /** The learner's own recent runs of the lesson's public scenarios, newest first, with the CLI's log tail. */
    async myRuns(learnerId: string, id: string): Promise<ReadonlyArray<McpRun>> {
        if (await this.labs.has(id)) return this.labs.runs(learnerId, id)
        await this.requirePart(learnerId, id, "3-scenarios")
        const known = new Set((await this.source.catalog(id)).scenarios.map((scenario) => scenario.id))
        const events = (this.feed === undefined ? [] : await this.feed.runEvents(learnerId, taskOf(id))).filter(
            (event) => known.has(event.checkId),
        )
        const runs = new Map<string, Array<McpRelayRunEvent>>()
        for (const event of events) runs.set(event.runId, [...(runs.get(event.runId) ?? []), event])
        return [...runs.entries()].slice(0, RUNS_MAX).map(([runId, items]) => this.runOf(runId, items))
    }

    /**
     * Sends a manifest for one public scenario to the learner's online device. The CLI shows the command and asks the learner
     * before it runs; the result comes back through `my_runs`. With no device listening nothing is sent and the answer carries the
     * exact command for the learner to run in their own terminal, which asks the same confirmation. A case of a lab is always run by the
     * learner in the folder of the lab: the answer is its command, and the result comes back through `my_runs` just the same.
     */
    async requestRun(
        learnerId: string,
        id: string,
        scenarioId: string,
        guardsOff: ReadonlyArray<string>,
    ): Promise<McpRunRequested> {
        if (await this.labs.has(id)) return this.labRunOf(learnerId, id, scenarioId, guardsOff)
        await this.requirePart(learnerId, id, "3-scenarios")
        const scenario = (await this.source.catalog(id)).scenarios.find((item) => item.id === scenarioId)
        if (scenario === undefined || !guardsOff.every((guard) => scenario.guards.includes(guard)))
            throw new McpError({ code: McpErrorCode.ScenarioUnknown })
        const command = scenarioCommandOf(id, scenarioId, guardsOff)
        const device =
            this.devices === undefined ? undefined : (await this.devices.devices(learnerId)).find((item) => item.online)
        if (device === undefined || this.feed === undefined)
            return { delivered: false, device: null, command, manifestId: null }
        const manifest = await this.feed.scenarioManifest(
            { learnerId, deviceId: device.id },
            { lessonId: id, scenarioId, guardsOff },
        )
        return {
            delivered: true,
            device: device.name,
            command: manifest.body.checks[0]?.command ?? command,
            manifestId: manifest.body.manifestId,
        }
    }

    /** The lab of a lesson that has one, or null; the gate of the course capability refuses a learner who may not open it. */
    private async labOf(learnerId: string, id: string, locale: LessonLocale): Promise<McpLab | null> {
        return (await this.labs.has(id)) ? this.labs.lab(learnerId, id, locale) : null
    }

    /** The command of one case of a lab; a case the lab does not have, or a guard, which no lab has, is unknown. */
    private async labRunOf(
        learnerId: string,
        id: string,
        caseId: string,
        guardsOff: ReadonlyArray<string>,
    ): Promise<McpRunRequested> {
        const found = (await this.labs.scenarios(learnerId, id)).find((item) => item.id === caseId)
        if (found === undefined || guardsOff.length > 0) throw new McpError({ code: McpErrorCode.ScenarioUnknown })
        return { delivered: false, device: null, command: found.command, manifestId: null }
    }

    /** The scenarios whose newest result on the learner's machine is red. */
    private async redScenariosOf(learnerId: string, id: string): Promise<Set<string>> {
        const red = new Set<string>()
        if (this.feed === undefined) return red
        const seen = new Set<string>()
        for (const event of await this.feed.runEvents(learnerId, taskOf(id))) {
            if (event.kind !== "check.result" || seen.has(event.checkId)) continue
            seen.add(event.checkId)
            if (event.passed === false) red.add(event.checkId)
        }
        return red
    }

    private view(learnerId: string, id: string, locale: LessonLocale): Promise<LessonView> {
        return this.lessons.find({ id, locale, learnerId })
    }

    /**
     * Refuses a part the learner may not read. A four-part lesson answers by part (the same entitlement setting the page and the
     * relay doors read: by default only the core part is free); a lesson without the four parts needs Premium as before.
     */
    private async requirePart(learnerId: string, id: string, part: McpEssentialPart): Promise<void> {
        const view = await this.view(learnerId, id, "vi")
        const locked = view.essential?.lockedParts
        const isOpen = locked === undefined ? view.isPremium : !locked.includes(part)
        if (!isOpen) throw new McpError({ code: McpErrorCode.PremiumRequired })
    }

    private runOf(runId: string, newestFirst: ReadonlyArray<McpRelayRunEvent>): McpRun {
        const result = newestFirst.find((event) => event.kind === "check.result")
        const log = [...newestFirst]
            .reverse()
            .flatMap((event) => (event.kind === "log" && event.text !== null ? [event.text] : []))
            .join("\n")
        const first = newestFirst[0]
        return {
            runId,
            scenario: first?.checkId ?? "",
            passed: result?.passed ?? null,
            exitCode: result?.exitCode ?? null,
            commit: result?.commit ?? null,
            at: first?.at ?? "",
            log: log.length === 0 ? null : log.slice(-LOG_TAIL_MAX),
        }
    }
}

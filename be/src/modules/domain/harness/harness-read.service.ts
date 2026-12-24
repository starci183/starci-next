import { Injectable } from "@nestjs/common"
import { IsNull, Not, type EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { isRecord } from "@modules/platform/primitives"
import { HarnessLogEvent } from "./harness.log-events"
import { missingLocalizedOf } from "./harness-store.policy"
import { InjectHarnessOptions } from "./harness.decorators"
import { HARNESS_DEFAULT_CI_OIDC_AUDIENCE, type HarnessOptions } from "./harness.options"
import { HARNESS_MESSAGES } from "./messages/harness.messages"
import { HarnessError, HarnessErrorCode } from "./errors/harness.error"
import type {
    HarnessBindingRef,
    HarnessPackKind,
    OptionalHarnessTool,
    OptionalLearnerId,
} from "./harness-view.contracts"
import type {
    HarnessBuildSummaryView,
    HarnessBuildView,
    HarnessDocRecord,
    HarnessDocSummaryView,
    HarnessDocView,
    HarnessDoctorView,
    HarnessGuideRecord,
    HarnessGuideSummaryView,
    HarnessGuideView,
    HarnessPageView,
    HarnessHubView,
    HarnessLocale,
    HarnessProbeRecord,
    HarnessProofRow,
    HarnessRunRow,
    HarnessTool,
    HarnessTrapView,
} from "./harness.contracts"
import {
    buildViewOf,
    docViewOf,
    guideOfProbeMap,
    guideViewOf,
    hubOf,
    probeResultOf,
    trapViewOf,
    type StoredBuild,
    type StoredTrap,
} from "./harness-progress.policy"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"
import { HarnessContentEntity } from "./persistence/entities/harness-content.entity"
import { HarnessStageProofEntity } from "./persistence/entities/harness-stage-proof.entity"

/** A tarball of one live content item with its hash and the version it was cut at. */
export interface HarnessPack {
    /** The gzip tarball bytes. */
    readonly content: Buffer
    /** The lowercase hex SHA-256 of `content`. */
    readonly sha256: string
    /** The content version (the commit). */
    readonly commit: string
}

const isStoredBuild = (value: unknown): value is StoredBuild =>
    isRecord(value) && typeof value["id"] === "string" && Array.isArray(value["stages"])

const isGuideRecord = (value: unknown): value is HarnessGuideRecord =>
    isRecord(value) && typeof value["slug"] === "string" && typeof value["tool"] === "string"

const isDocRecord = (value: unknown): value is HarnessDocRecord =>
    isRecord(value) && typeof value["slug"] === "string" && Array.isArray(value["sections"])

const isProbeRecord = (value: unknown): value is HarnessProbeRecord =>
    isRecord(value) && typeof value["id"] === "string" && typeof value["tool"] === "string"

const isStoredTrap = (value: unknown): value is StoredTrap =>
    isRecord(value) && typeof value["id"] === "string" && Array.isArray(value["tools"])

const summaryOf = (view: HarnessBuildView): HarnessBuildSummaryView => ({
    id: view.id,
    order: view.order,
    title: view.title,
    summary: view.summary,
    keys: view.keys,
    stageCount: view.stageCount,
    practisingStages: view.practisingStages,
    provedStages: view.provedStages,
    state: view.state,
})

@Injectable()
/**
 * The learner reads of /harness (free for everyone: no Premium question is asked anywhere here): the hub, the builds with the
 * state of each stage, the guides, the docs, the doctor and the trial. The relay owns the relayed results, so a caller hands them
 * in as rows; this service adds the attested proofs and the project bindings it owns. Hidden build files and trap hashes never
 * leave the pack door.
 */
export class HarnessReadService {
    private readonly audience: string

    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectLogger() private readonly logger: Logger,
        @InjectHarnessOptions() options: HarnessOptions,
    ) {
        this.audience = options.ciOidcAudience ?? HARNESS_DEFAULT_CI_OIDC_AUDIENCE
    }

    /** The three parts with the learner's counts. */
    async hub(
        learnerId: OptionalLearnerId,
        locale: HarnessLocale,
        buildRuns: ReadonlyArray<HarnessRunRow>,
        doctorRows: ReadonlyArray<HarnessRunRow>,
    ): Promise<HarnessHubView> {
        const [builds, guides, probes, docs] = await Promise.all([
            this.buildViews(learnerId, locale, buildRuns),
            this.records("guide", isGuideRecord),
            this.records("probe", isProbeRecord),
            this.records("doc", isDocRecord),
        ])
        return {
            parts: hubOf({
                builds,
                guides,
                probes,
                doctorRows,
                docs,
                words: (key) => HARNESS_MESSAGES[locale][key] ?? key,
            }),
        }
    }

    /** Every live build with the learner's stage states. */
    async builds(
        learnerId: OptionalLearnerId,
        locale: HarnessLocale,
        buildRuns: ReadonlyArray<HarnessRunRow>,
    ): Promise<ReadonlyArray<HarnessBuildSummaryView>> {
        return (await this.buildViews(learnerId, locale, buildRuns)).map((view) => summaryOf(view))
    }

    /** One build with its stages and steps; an unknown id is HARNESS_NOT_FOUND. */
    async build(
        learnerId: OptionalLearnerId,
        locale: HarnessLocale,
        id: string,
        buildRuns: ReadonlyArray<HarnessRunRow>,
    ): Promise<HarnessBuildView> {
        const view = (await this.buildViews(learnerId, locale, buildRuns)).find((each) => each.id === id)
        if (view === undefined) throw new HarnessError({ code: HarnessErrorCode.NotFound })
        return view
    }

    /** The guides of one tool in order. */
    async guides(tool: HarnessTool, locale: HarnessLocale): Promise<ReadonlyArray<HarnessGuideSummaryView>> {
        return (await this.records("guide", isGuideRecord))
            .filter((guide) => guide.tool === tool)
            .map((guide) => ({
                tool: guide.tool,
                slug: guide.slug,
                order: guide.order,
                title: guide.title[locale],
                summary: guide.summary[locale],
                minutes: guide.minutes,
            }))
    }

    /** One guide with its sections and the learner's results of its probes. */
    async guide(
        tool: HarnessTool,
        slug: string,
        locale: HarnessLocale,
        doctorRows: ReadonlyArray<HarnessRunRow>,
    ): Promise<HarnessGuideView> {
        const guide = await this.one("guide", `${tool}/${slug}`, isGuideRecord)
        const probes = (await this.records("probe", isProbeRecord)).filter((probe) => probe.tool === tool)
        return guideViewOf(guide, probes, locale, doctorRows)
    }

    /** The docs in order. */
    async docs(locale: HarnessLocale): Promise<ReadonlyArray<HarnessDocSummaryView>> {
        return (await this.records("doc", isDocRecord)).map((doc) => ({
            slug: doc.slug,
            order: doc.order,
            title: doc.title[locale],
            summary: doc.summary[locale],
            minutes: doc.minutes,
        }))
    }

    /** One doc with its sections. */
    async doc(slug: string, locale: HarnessLocale): Promise<HarnessDocView> {
        return docViewOf(await this.one("doc", slug, isDocRecord), locale)
    }

    /**
     * Every live guide and doc as text pages in one locale, in order. It reads only the kinds `guide` and `doc` and builds no probe
     * result, so a build kit, a hidden part, a doctor probe or a trial trap is never in it (the AI search reads this).
     */
    async pages(locale: HarnessLocale): Promise<ReadonlyArray<HarnessPageView>> {
        const guides = (await this.records("guide", isGuideRecord)).map((guide): HarnessPageView => {
            const view = guideViewOf(guide, [], locale, [])
            return {
                kind: "guide",
                tool: guide.tool,
                slug: guide.slug,
                title: view.title,
                summary: view.summary,
                sections: view.sections,
            }
        })
        const docs = (await this.records("doc", isDocRecord)).map((doc): HarnessPageView => {
            const view = docViewOf(doc, locale)
            return {
                kind: "doc",
                tool: null,
                slug: doc.slug,
                title: view.title,
                summary: view.summary,
                sections: view.sections,
            }
        })
        return [...guides, ...docs]
    }

    /** The probes of one tool with the learner's newest result of each. */
    async doctor(
        tool: HarnessTool,
        locale: HarnessLocale,
        doctorRows: ReadonlyArray<HarnessRunRow>,
    ): Promise<HarnessDoctorView> {
        const [probes, guides] = await Promise.all([
            this.records("probe", isProbeRecord),
            this.records("guide", isGuideRecord),
        ])
        const guideOf = guideOfProbeMap(guides)
        const views = probes
            .filter((probe) => probe.tool === tool)
            .map((probe) => probeResultOf(probe, guideOf.get(`${tool}/${probe.id}`) ?? null, locale, doctorRows))
        return {
            tool,
            probes: views,
            passed: views.filter((view) => view.status === "passed").length,
            total: views.length,
        }
    }

    /** The traps, for one tool or all, with the learner's newest trial result. */
    async trials(
        locale: HarnessLocale,
        tool: OptionalHarnessTool,
        trialRows: ReadonlyArray<HarnessRunRow>,
    ): Promise<ReadonlyArray<HarnessTrapView>> {
        return (await this.records("trap", isStoredTrap))
            .filter((trap) => tool === null || trap.tools.includes(tool))
            .map((trap) => trapViewOf(trap, locale, tool, trialRows))
    }

    /** The stored build records, for the manifest and the proof. */
    storedBuilds(): Promise<ReadonlyArray<StoredBuild>> {
        return this.records("build", isStoredBuild)
    }

    /** The stored trap of an id, for the manifest; an unknown id is HARNESS_NOT_FOUND. */
    trap(id: string): Promise<StoredTrap> {
        return this.one("trap", id, isStoredTrap)
    }

    /** The live pack of a build, a trap or a doctor tool; none is HARNESS_NOT_FOUND. */
    async pack(kind: HarnessPackKind, key: string): Promise<HarnessPack> {
        const contentKey = /^[a-z0-9][a-z0-9-]{0,63}$/u.test(key) ? key : ""
        const row = await this.entityManager.findOne(HarnessContentEntity, {
            select: { version: true, pack: true, packSha256: true },
            where: { kind, contentKey, status: "published", pack: Not(IsNull()) },
        })
        if (row === null || row.pack === null || row.packSha256 === null) {
            throw new HarnessError({ code: HarnessErrorCode.NotFound })
        }
        return { content: row.pack, sha256: row.packSha256, commit: row.version }
    }

    /** The attested results of a learner, newest per e2e; a caller inside a transaction passes its manager to read what it just wrote. */
    async proofs(
        learnerId: string,
        manager: EntityManager = this.entityManager,
    ): Promise<ReadonlyArray<HarnessProofRow>> {
        const rows = await manager
            .createQueryBuilder(HarnessStageProofEntity, "proof")
            .distinctOn(["proof.buildId", "proof.stageId", "proof.e2eId"])
            .where("proof.learnerId = :learnerId", { learnerId })
            .orderBy("proof.buildId", "ASC")
            .addOrderBy("proof.stageId", "ASC")
            .addOrderBy("proof.e2eId", "ASC")
            .addOrderBy("proof.recordedAt", "DESC")
            .addOrderBy("proof.runId", "DESC")
            .limit(LIST_ROWS_MAX)
            .getMany()
        return rows.map((row) => ({
            buildId: row.buildId,
            stageId: row.stageId,
            e2eId: row.e2eId,
            passed: row.passed,
            runId: row.runId,
            commit: row.commitSha,
            at: row.recordedAt.toISOString(),
        }))
    }

    private bindingOf(bindings: ReadonlyArray<HarnessBuildBindingEntity>, buildId: string): HarnessBindingRef | null {
        const found = bindings.find((binding) => binding.buildId === buildId)
        return found === undefined ? null : { repository: found.repository, bindingId: found.bindingId }
    }

    private async buildViews(
        learnerId: OptionalLearnerId,
        locale: HarnessLocale,
        buildRuns: ReadonlyArray<HarnessRunRow>,
    ): Promise<ReadonlyArray<HarnessBuildView>> {
        const [builds, proofs, bindings] = await Promise.all([
            this.records("build", isStoredBuild),
            learnerId === undefined ? Promise.resolve([]) : this.proofs(learnerId),
            learnerId === undefined
                ? Promise.resolve([])
                : this.entityManager.find(HarnessBuildBindingEntity, {
                      where: { learnerId },
                      take: LIST_ROWS_MAX,
                  }),
        ])
        return builds.map((build) =>
            buildViewOf(
                build,
                locale,
                buildRuns.filter((row) => row.taskId === `harness:build:${build.id}`),
                proofs,
                this.bindingOf(bindings, build.id),
                this.audience,
            ),
        )
    }

    private async records<T>(kind: string, guard: (value: unknown) => value is T): Promise<ReadonlyArray<T>> {
        const rows = await this.entityManager.find(HarnessContentEntity, {
            where: { kind, status: "published" },
            order: { sortIndex: "ASC", contentKey: "ASC" },
            take: LIST_ROWS_MAX,
        })
        const result: Array<T> = []
        for (const row of rows) {
            if (this.isDrawable(row) && guard(row.content)) result.push(row.content)
        }
        return result
    }

    /** Whether a stored row is the contract's shape; a row that is not is logged with its key and left out, so one bad record never empties a section. */
    private isDrawable(row: HarnessContentEntity): boolean {
        const missing = missingLocalizedOf(row.kind, row.content)
        if (missing.length === 0) return true
        this.logger.warn(HarnessLogEvent.StoredInvalid, {
            kind: row.kind,
            key: row.contentKey,
            version: row.version,
            missing: missing.join(","),
        })
        return false
    }

    private async one<T>(kind: string, key: string, guard: (value: unknown) => value is T): Promise<T> {
        const row = await this.entityManager.findOne(HarnessContentEntity, {
            where: { kind, contentKey: key, status: "published" },
        })
        if (row === null || !this.isDrawable(row) || !guard(row.content)) {
            throw new HarnessError({ code: HarnessErrorCode.NotFound })
        }
        return row.content
    }
}

import { Injectable } from "@nestjs/common"
import type { KeyObject } from "node:crypto"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectRealtimeHub, type RealtimeHub } from "@modules/platform/realtime"
import { milestoneIn, ProjectCheckSetService } from "@modules/domain/project"
import { RelayError, RelayErrorCode } from "./errors/relay.error"
import { InjectRelayEntitlement, type RelayEntitlementPort } from "./relay-entitlement.port"
import { isFreeEssentialPart } from "./relay-lesson-access.policy"
import {
    InjectRelayHarnessReader,
    type RelayHarnessPack,
    type RelayHarnessPackKind,
    type RelayHarnessReaderPort,
} from "./relay-harness.port"
import {
    InjectRelayLessonContent,
    relayLessonBugCheckId,
    type RelayEssentialPart,
    type RelayLessonContentPort,
    type RelayLessonSourcePack,
} from "./relay-lesson.port"
import { InjectRelayOptions } from "./relay.decorators"
import type { RelayOptions } from "./relay.options"
import type { DevicePrincipal } from "./relay.contracts"
import { RelayRunAnnouncementService } from "./relay-run-announcement.service"
import { RelayLessonService, isBugRun, type LessonScenarioRunView } from "./relay-lesson.service"
import { isHarnessTask } from "./relay-harness.policy"
import {
    harnessBuildManifestOf,
    harnessDoctorManifestOf,
    harnessTargetOfTask,
    harnessTrialManifestOf,
} from "./relay-harness-manifest.policy"
import {
    LESSON_SOURCE_MAX_BYTES,
    lessonBugsPathOf,
    lessonIdOfTask,
    lessonManifestOf,
    lessonSourcePathOf,
    tierBelow,
} from "./relay-lesson-manifest.policy"
import { LAB_TASK_PREFIX, isLabUploadKind, labIdsOfTask, labTaskIdOf } from "./relay-lab.policy"
import type { ManifestLab } from "./relay-lab.contracts"
import type {
    LearnerRunEvent,
    ManifestHarness,
    ManifestLesson,
    ManifestRequest,
    RelayUpload,
    ScenarioRunRequest,
    SignedManifest,
    UploadReceipt,
} from "./relay-feed.contracts"
import {
    PROJECT_CHECKS,
    manifestIdOf,
    projectRunOf,
    relayDeviceTopic,
    resultDetailOf,
    scenarioCheckOf,
    signManifest,
    signingKeyOf,
    uploadValid,
} from "./relay-feed.policy"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"

const belowIdsOf = (
    request: ManifestRequest | undefined,
    stored: NonNullable<Awaited<ReturnType<RelayLessonContentPort["getRunnable"]>>>,
): ReadonlyArray<string> => {
    const challenge = request?.challenge
    if (challenge === undefined) return []
    const below = tierBelow(challenge)
    if (below === null) return (stored.essential.bugs?.tests ?? []).map((test) => relayLessonBugCheckId(test.id))
    return (stored.essential.challenges.find((each) => each.level === below)?.hidden ?? []).map((each) => each.id)
}

@Injectable()
/**
 * The relay feed of one paired device: signed task manifests pushed to it, and the practice events it uploads, stored once
 * per client event id and acknowledged on its push topic. Uploads are practice, never proof (contract.relay.channel).
 */
export class RelayFeedService {
    private readonly key: KeyObject

    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectRealtimeHub() private readonly hub: RealtimeHub,
        @InjectRelayEntitlement() private readonly entitlement: RelayEntitlementPort,
        private readonly checks: ProjectCheckSetService,
        @InjectRelayOptions() options: RelayOptions,
        private readonly lessons: RelayLessonService,
        @InjectRelayLessonContent() private readonly content: RelayLessonContentPort,
        @InjectRelayHarnessReader() private readonly harness: RelayHarnessReaderPort,
        private readonly announcements: RelayRunAnnouncementService,
    ) {
        this.key = signingKeyOf(options.manifestSigningKey?.reveal() ?? null)
    }

    /**
     * The tarball of one live harness pack, from the app's own copy the harness reader reads (/harness is free, so no
     * entitlement is asked); a pack it does not hold is RELAY_HARNESS_NOT_FOUND.
     */
    async harnessPack(kind: RelayHarnessPackKind, key: string): Promise<RelayHarnessPack> {
        const pack = await this.harness.getPack(kind, key)
        if (pack === null) throw new RelayError({ code: RelayErrorCode.HarnessNotFound })
        return pack
    }

    /**
     * Issues the signed manifest of a task to the device, and pushes it to the device's topic. With a project run request the
     * manifest carries the learner's own test command and the milestone's concepts; without one it carries the default check.
     * A lesson task (`lesson:<slug>`) carries no check and the signed lesson section instead (SCENARIO-CONTRACT v2): Premium
     * is needed, and a challenge tier only once the hidden scenarios of the tier below are all green.
     */
    async manifest(device: DevicePrincipal, taskId: string, request?: ManifestRequest): Promise<SignedManifest> {
        if (!/^[A-Za-z0-9._:/-]{1,100}$/u.test(taskId)) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        // A lab manifest is issued only by the lab doors (`labManifest`), never by this generic door.
        if (taskId.startsWith(LAB_TASK_PREFIX)) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        await this.requireSubscriberForProject(device.learnerId, taskId)
        const milestone =
            request?.milestone === undefined ? null : milestoneIn(await this.checks.current(), request.milestone)
        const run = milestone === null ? null : projectRunOf({ ...request, milestone })
        if (request?.milestone !== undefined && run === null)
            throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        const lesson = await this.lessonSection(device, taskId, request)
        const harness = await this.harnessSection(taskId)
        const issuedAt = this.clock.now().toISOString()
        const signed = signManifest(
            {
                manifestId: manifestIdOf(device.deviceId, taskId, issuedAt),
                taskId,
                learnerId: device.learnerId,
                deviceId: device.deviceId,
                issuedAt,
                checks: lesson === null && harness === null ? (run?.checks ?? PROJECT_CHECKS) : [],
                ...(run === null ? {} : { plan: run.plan }),
                ...(lesson === null ? {} : { lesson }),
                ...(harness === null ? {} : { harness }),
            },
            this.key,
        )
        await this.hub.publish(relayDeviceTopic(device.learnerId, device.deviceId), {
            id: `manifest:${signed.body.manifestId}`,
            type: "manifest",
            manifest: signed,
        })
        return signed
    }

    /**
     * Signs the manifest of one lab action (task `course:<courseId>/<lessonId>`) and pushes it to the device's topic. The caller (the lab
     * service) has already checked the learner's access, the lab contract and that the device is online.
     */
    async labManifest(device: DevicePrincipal, lab: ManifestLab): Promise<SignedManifest> {
        const taskId = labTaskIdOf(lab.courseId, lab.lessonId)
        const issuedAt = this.clock.now().toISOString()
        const signed = signManifest(
            {
                manifestId: manifestIdOf(
                    device.deviceId,
                    `${taskId}:${lab.action}:${lab.grade?.submissionId ?? lab.chaosOn.join(",")}`,
                    issuedAt,
                ),
                taskId,
                learnerId: device.learnerId,
                deviceId: device.deviceId,
                issuedAt,
                checks: [],
                lab,
            },
            this.key,
        )
        await this.hub.publish(relayDeviceTopic(device.learnerId, device.deviceId), {
            id: `manifest:${signed.body.manifestId}`,
            type: "manifest",
            manifest: signed,
        })
        return signed
    }

    /**
     * The signed harness section of a `harness:build:<id>` task, or null for any other task. /harness is free for everyone, so no
     * entitlement is asked; an unknown build or a tarball the CLI could not take is RELAY_HARNESS_NOT_FOUND.
     */
    private async harnessSection(taskId: string): Promise<ManifestHarness | null> {
        const target = harnessTargetOfTask(taskId)
        if (target === null) return null
        const section = await this.harnessSectionOf(target)
        if (section === null) throw new RelayError({ code: RelayErrorCode.HarnessNotFound })
        return section
    }

    private async harnessSectionOf(
        target: NonNullable<ReturnType<typeof harnessTargetOfTask>>,
    ): Promise<ManifestHarness | null> {
        if (target.kind === "build") {
            const build = (await this.harness.getStoredBuilds()).find((each) => each.id === target.key)
            const pack = await this.harness.getPackHead("build", target.key)
            if (build === undefined || pack === null) return null
            return harnessBuildManifestOf(build, {
                sha256: pack.sha256,
                commit: pack.commit,
                size: pack.size,
            })
        }
        if (target.kind === "doctor") {
            const pack = await this.harness.getPackHead("doctor-pack", target.key)
            if (pack === null) return null
            return harnessDoctorManifestOf(target.key, {
                sha256: pack.sha256,
                commit: pack.commit,
                size: pack.size,
            })
        }
        const pack = await this.harness.getPackHead("trap", target.key)
        if (pack === null) return null
        return harnessTrialManifestOf(target.key, {
            sha256: pack.sha256,
            commit: pack.commit,
            size: pack.size,
        })
    }

    /** The signed lesson section of a lesson task, or null for any other task; refuses what the learner may not run. */
    private async lessonSection(
        device: DevicePrincipal,
        taskId: string,
        request: ManifestRequest | undefined,
    ): Promise<ManifestLesson | null> {
        const lessonId = lessonIdOfTask(taskId)
        if (lessonId === null) {
            if (request?.scenario !== undefined || request?.challenge !== undefined || request?.bugs === true)
                throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
            return null
        }
        // A challenge run is Challenges; any other lesson run (the scenarios, the bug pack and the lesson section) is Scenarios.
        await this.requirePart(device.learnerId, request?.challenge === undefined ? "3-scenarios" : "4-apply")
        const stored = await this.content.getRunnable(lessonId)
        if (stored === null) throw new RelayError({ code: RelayErrorCode.LessonNotRunnable })
        const bugTests = stored.essential.bugs?.tests ?? []
        const belowIds = belowIdsOf(request, stored)
        const [isBelowGreen, isFinalOpen] = await Promise.all([
            this.lessons.allGreen(device.learnerId, lessonId, belowIds),
            request?.bugs === true
                ? this.lessons.allGreen(
                      device.learnerId,
                      lessonId,
                      bugTests.filter((test) => !test.isFinal).map((test) => relayLessonBugCheckId(test.id)),
                  )
                : Promise.resolve(false),
        ])
        const bugsLink =
            stored.bugs === null || stored.bugs.size > LESSON_SOURCE_MAX_BYTES
                ? null
                : { url: lessonBugsPathOf(lessonId), sha256: stored.bugs.sha256, commit: stored.version }
        const link =
            stored.source === null || stored.source.size > LESSON_SOURCE_MAX_BYTES
                ? null
                : { url: lessonSourcePathOf(lessonId), sha256: stored.source.sha256, commit: stored.version }
        const result = lessonManifestOf(
            lessonId,
            stored.essential,
            { scenario: request?.scenario, challenge: request?.challenge, bugs: request?.bugs },
            () => isBelowGreen,
            link,
            { link: bugsLink, isFinalOpen },
        )
        if (result.kind === "locked") throw new RelayError({ code: RelayErrorCode.ChallengeLocked })
        if (result.kind === "not-runnable") throw new RelayError({ code: RelayErrorCode.LessonNotRunnable })
        return result.lesson
    }

    /**
     * The `source/` tarball of the live version of a lesson for a paired device whose learner may study it (Premium), the
     * same bytes the manifest signed the sha256 of (cached by lesson and content commit). It holds the contents of `source/`
     * only, never `hidden/`; no learner-supplied path or commit is read.
     */
    sourceDownload(device: DevicePrincipal, lessonId: string): Promise<RelayLessonSourcePack> {
        return this.downloadArchive(device, lessonId, "2-source", (content) => content.getSourceArchive(lessonId))
    }

    /**
     * The tarball of the bug pack (`bugs/source/`) of the live version of a lesson, for a paired device whose learner may
     * read scenarios (Premium): the bytes the manifest signed the sha256 of. Never `source/` or `hidden/`.
     */
    bugsDownload(device: DevicePrincipal, lessonId: string): Promise<RelayLessonSourcePack> {
        return this.downloadArchive(device, lessonId, "3-scenarios", (content) => content.getBugsArchive(lessonId))
    }

    private async downloadArchive(
        device: DevicePrincipal,
        lessonId: string,
        part: RelayEssentialPart,
        fetchPack: (content: RelayLessonContentPort) => Promise<RelayLessonSourcePack | null>,
    ): Promise<RelayLessonSourcePack> {
        if (!/^[a-z0-9-]{1,100}$/u.test(lessonId)) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        await this.requirePart(device.learnerId, part)
        const pack = await fetchPack(this.content)
        if (pack === null) throw new RelayError({ code: RelayErrorCode.LessonNotRunnable })
        return pack
    }

    /**
     * The newest relayed run of each scenario and challenge tier of a lesson, for the learner who asks. Scenario runs belong
     * to Scenarios and challenge runs to Apply: a learner who may read neither part is refused (never an empty answer that
     * hides the lock), and one who may read only one part gets only that part's runs.
     */
    async lessonRuns(learnerId: string, lessonId: string): Promise<ReadonlyArray<LessonScenarioRunView>> {
        const [scenarios, challenges] = await Promise.all([
            this.mayReadPart(learnerId, "3-scenarios"),
            this.mayReadPart(learnerId, "4-apply"),
        ])
        if (!scenarios && !challenges) throw new RelayError({ code: RelayErrorCode.LessonPremiumRequired })
        const runs = await this.lessons.runs(learnerId, lessonId)
        // The bug-pack tests have their own read (lessonBugResults), which releases their texts as they are earned.
        return runs.filter((run) => !isBugRun(run) && (run.challengeTier === null ? scenarios : challenges))
    }

    /**
     * Issues the signed manifest of one scenario run to the device and pushes it to the device's topic. The manifest carries the
     * one allowlisted `starci-relay run` command; the CLI shows it and asks the learner before it runs anything.
     */
    async scenarioManifest(device: DevicePrincipal, request: ScenarioRunRequest): Promise<SignedManifest> {
        const check = scenarioCheckOf(request)
        if (check === null) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        await this.requirePart(device.learnerId, "3-scenarios")
        const issuedAt = this.clock.now().toISOString()
        const signed = signManifest(
            {
                manifestId: manifestIdOf(device.deviceId, `lesson:${request.lessonId}:${check.command}`, issuedAt),
                taskId: `lesson:${request.lessonId}`,
                learnerId: device.learnerId,
                deviceId: device.deviceId,
                issuedAt,
                checks: [check],
            },
            this.key,
        )
        await this.hub.publish(relayDeviceTopic(device.learnerId, device.deviceId), {
            id: `manifest:${signed.body.manifestId}`,
            type: "manifest",
            manifest: signed,
        })
        return signed
    }

    /** The learner's own stored results and logs of one task, newest first; another learner's events are never read. */
    async runEvents(learnerId: string, taskId: string): Promise<ReadonlyArray<LearnerRunEvent>> {
        const rows = await this.entityManager
            .createQueryBuilder(RelayEventEntity, "e")
            .where("e.learnerId = :learnerId", { learnerId })
            .andWhere("e.taskId = :taskId", { taskId })
            .andWhere("e.kind IN (:...kinds)", { kinds: ["check.result", "log"] })
            .andWhere("e.checkId IS NOT NULL")
            .orderBy("e.createdAt", "DESC")
            .addOrderBy("e.eventId", "ASC")
            .limit(LIST_ROWS_MAX)
            .getMany()
        return rows.map((row) => ({
            runId: row.runId,
            kind: row.kind === "log" ? "log" : "check.result",
            checkId: row.checkId ?? "",
            passed: row.passed,
            exitCode: row.exitCode,
            commit: row.commitSha,
            text: row.kind === "log" ? row.body : null,
            at: row.createdAt.toISOString(),
        }))
    }

    /**
     * Stores one upload of the device once per client event id and acknowledges it on the device's topic; a resend stores
     * nothing and is acknowledged again, so a CLI that lost the ack clears its queue. A /harness result and a lesson result are told
     * to learning in the transaction that stores them.
     */
    async upload(device: DevicePrincipal, upload: RelayUpload): Promise<UploadReceipt> {
        // The four lab kinds change the lab state, not the event log: they are stored and applied by the lab service.
        if (!uploadValid(upload) || isLabUploadKind(upload.kind))
            throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        await this.requireSubscriberForProject(device.learnerId, upload.taskId)
        const resultDetail = resultDetailOf(upload)
        const existing = await this.entityManager
            .findOne(RelayEventEntity, { where: { deviceId: device.deviceId, eventId: upload.eventId } })
            .catch((cause: unknown) => {
                throw new RelayError({ code: RelayErrorCode.Unavailable, cause })
            })
        if (existing === null) {
            const event = Object.assign(new RelayEventEntity(), {
                deviceId: device.deviceId,
                eventId: upload.eventId,
                learnerId: device.learnerId,
                kind: upload.kind,
                taskId: upload.taskId,
                runId: upload.runId,
                checkId: upload.checkId ?? null,
                conceptId: upload.conceptId ?? null,
                slot: upload.slot ?? null,
                ref: upload.ref ?? null,
                passed: upload.passed ?? null,
                exitCode: upload.exitCode ?? null,
                durationMs: upload.durationMs ?? null,
                commitSha: upload.commit ?? null,
                body: (upload.kind === "manifest.ack" ? upload.manifestId : upload.text) ?? null,
                createdAt: this.clock.now(),
                detail: resultDetail === null ? null : { ...resultDetail },
            })
            await this.entityManager
                .transaction(async (manager) => {
                    await this.announcements.announce(manager, await manager.save(RelayEventEntity, event))
                })
                .catch((cause: unknown) => {
                    throw new RelayError({ code: RelayErrorCode.Unavailable, cause })
                })
        }
        await this.hub.publish(relayDeviceTopic(device.learnerId, device.deviceId), {
            id: `ack:${upload.eventId}`,
            type: "ack",
            eventId: upload.eventId,
        })
        return { eventId: upload.eventId, accepted: true }
    }

    /** True when the learner may read a part of an Essentials lesson: a free part, or any part with Premium. */
    private async mayReadPart(learnerId: string, part: RelayEssentialPart): Promise<boolean> {
        return isFreeEssentialPart(part) || (await this.entitlement.getHasActiveEntitlement(learnerId))
    }

    /** Refuses a part of an Essentials lesson the learner may not read with RELAY_LESSON_PREMIUM_REQUIRED. */
    private async requirePart(learnerId: string, part: RelayEssentialPart): Promise<void> {
        if (!(await this.mayReadPart(learnerId, part)))
            throw new RelayError({ code: RelayErrorCode.LessonPremiumRequired })
    }

    /**
     * Projects are subscription-only: a manifest or an upload of any task that is not a lesson is a project run, and a learner without
     * Premium is refused before anything is signed, stored or pushed. A lesson task keeps its own access rules, a lab task keeps the lab service's (its logs may land after Premium lapsed), and a harness task is free for everyone (owner 2026-11-17).
     */
    private async requireSubscriberForProject(learnerId: string, taskId: string): Promise<void> {
        if (lessonIdOfTask(taskId) !== null || isHarnessTask(taskId) || labIdsOfTask(taskId) !== null) return
        if (!(await this.entitlement.getHasActiveEntitlement(learnerId)))
            throw new RelayError({ code: RelayErrorCode.ProjectPremiumRequired })
    }
}

import { Injectable } from "@nestjs/common"
import { In, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { advisoryXactLock, InjectEntityManagerOf } from "@modules/platform/database"
import { InjectRealtimeHub, type RealtimeHub } from "@modules/platform/realtime"
import { RelayError, RelayErrorCode } from "./errors/relay.error"
import { InjectRelayEntitlement, type RelayEntitlementPort } from "./relay-entitlement.port"
import type { DevicePrincipal, RelayDevice } from "./relay.contracts"
import type { RelayUpload, UploadReceipt } from "./relay-feed.contracts"
import { relayDeviceTopic, uploadValid } from "./relay-feed.policy"
import { RelayDeviceService } from "./relay-device.service"
import { RelayFeedService } from "./relay-feed.service"
import {
    LAB_BOOT_STAGES,
    type CourseLabRequested,
    type CourseLabSubmitted,
    type CourseLabView,
    type LabAction,
    type RelayLabBootFacts,
    type RelayLabContract,
    type RelayLabCut,
    type RelayLabGradeFacts,
} from "./relay-lab.contracts"
import { InjectRelayLabCases, type RelayLabCasesPort } from "./relay-lab-cases.port"
import { InjectRelayLabContract, type RelayLabContractPort } from "./relay-lab-contract.port"
import {
    LAB_LOG_EVENTS_MAX,
    LAB_SUBMISSION_TIMEOUT_MS,
    chaosOnOf,
    cutNeedsSolved,
    gradeSectionOf,
    gradeVerdictOf,
    hiddenFilesValid,
    labArchiveOf,
    labDirValid,
    labIdValid,
    labIdsOfTask,
    labPhaseOf,
    labSectionOf,
    labSourceOf,
    labTaskIdOf,
    mergedLabFilesOf,
    nonceOf,
    seedOrderOf,
    type LabArchive,
    type LabLinks,
} from "./relay-lab.policy"
import {
    bootMapOf,
    bootViewOf,
    deviceStateOf,
    extractInsertedId,
    filesSnapshotOf,
    logsOf,
    submissionViewOf,
    testsSnapshotOf,
    type LabLogRow,
} from "./relay-lab-view.mapper"
import { RelayDeviceEntity } from "./persistence/entities/relay-device.entity"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RelayLabEventEntity } from "./persistence/entities/relay-lab-event.entity"
import { RelayLabStateEntity } from "./persistence/entities/relay-lab-state.entity"
import { RelayLabSubmissionEntity } from "./persistence/entities/relay-lab-submission.entity"

/** The most hints and milliseconds a submission carries. */
const HINTS_MAX = 1000
const TIME_SPENT_MAX_MS = 2_000_000_000

/** The learner who submits: who they are and the access token that proves it, with which their cases are read. */
export interface CourseLabSubmitter {
    /** The learner id. */
    readonly learnerId: string
    /** The learner's own access token; it goes to the service that holds their cases and nowhere else. */
    readonly accessToken: string
}

/** What the learner supplies with a submission. */
export interface CourseLabSubmission {
    /** The hints the learner opened. */
    readonly hintsOpened: number
    /** The time the learner spent, in milliseconds. */
    readonly timeSpentMs: number
}

/** Course and lesson id pair identifying one lab. */
interface LabIds {
    readonly courseId: string
    readonly lessonId: string
}

@Injectable()
/**
 * The lab of a lesson on the learner's machine: the state it last synced, the doors that ask it to boot, test, switch chaos or grade, and the
 * upload kinds it answers with. Grading runs on the learner's machine against the hidden tests the relay sends for one run; the result is
 * accepted only with the device's Ed25519 signature over the submission's own nonce (practice level, never proof). No hidden file or
 * hidden test text is ever in a read.
 */
export class RelayLabService {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectRealtimeHub() private readonly hub: RealtimeHub,
        @InjectRelayEntitlement() private readonly entitlement: RelayEntitlementPort,
        private readonly devices: RelayDeviceService,
        private readonly feed: RelayFeedService,
        @InjectRelayLabContract() private readonly contracts: RelayLabContractPort,
        @InjectRelayLabCases() private readonly cases: RelayLabCasesPort,
    ) {}

    /** The lab of one lesson for the learner: what their machine last synced, with the device state and the newest submission. */
    async view(learnerId: string, courseId: string, lessonId: string): Promise<CourseLabView> {
        const contract = await this.requireLab(learnerId, courseId, lessonId)
        const taskId = labTaskIdOf(courseId, lessonId)
        const [state, logEntities, submission, isSolved, devices] = await Promise.all([
            this.entityManager.findOne(RelayLabStateEntity, { where: { learnerId, courseId, lessonId } }),
            this.entityManager
                .createQueryBuilder(RelayEventEntity, "e")
                .where("e.learnerId = :learnerId", { learnerId })
                .andWhere("e.taskId = :taskId", { taskId })
                .andWhere("e.kind = :kind", { kind: "log" })
                .andWhere("e.checkId IS NOT NULL")
                .andWhere("e.body IS NOT NULL")
                .orderBy("e.createdAt", "DESC")
                .addOrderBy("e.eventId", "DESC")
                .limit(LAB_LOG_EVENTS_MAX)
                .getMany(),
            this.entityManager.findOne(RelayLabSubmissionEntity, {
                where: { learnerId, courseId, lessonId },
                order: { createdAt: "DESC", id: "ASC" },
            }),
            this.isSolved(learnerId, courseId, lessonId),
            this.devices.devices(learnerId),
        ])
        const device = deviceStateOf(devices)
        const bootByStage = bootMapOf(state?.boot)
        const boot = LAB_BOOT_STAGES.flatMap((stage) => {
            const reported = bootByStage.get(stage)
            return reported === undefined ? [] : [reported]
        })
        const testsSnap = testsSnapshotOf(state?.tests)
        const filesSnap = filesSnapshotOf(state?.files)
        const results = new Map((testsSnap?.tests ?? []).map((test) => [test.id, test]))
        const logRows: ReadonlyArray<LabLogRow> = logEntities.flatMap((row) =>
            row.checkId !== null && row.body !== null ? [{ checkId: row.checkId, body: row.body }] : [],
        )
        return {
            courseId,
            lessonId,
            device,
            phase: labPhaseOf(boot),
            boot,
            tests: contract.tests.map((test) => {
                const result = results.get(test.id)
                return {
                    id: test.id,
                    name: { vi: test.name.vi, en: test.name.en },
                    passed: result?.passed ?? null,
                    durationMs: result?.durationMs ?? null,
                    message: result === undefined || result.passed ? null : result.message,
                }
            }),
            files: (filesSnap?.files ?? []).map((file) => ({
                path: file.path,
                text: file.text,
                sha256: file.sha256,
            })),
            logs: logsOf(contract, logRows),
            chaosOn: [...(state?.chaosOn ?? [])],
            chaos: contract.chaos.map((each) => ({ id: each.id, label: { vi: each.label.vi, en: each.label.en } })),
            lastSyncedAt: state?.lastSyncedAt?.toISOString() ?? null,
            connectionLost: state !== null && device !== "online",
            learnerFile: contract.learnerFile ?? null,
            matrix:
                contract.grading?.matrix === undefined
                    ? null
                    : {
                          steps: [...contract.grading.matrix.steps],
                          faults: [...contract.grading.matrix.faults],
                      },
            solutionUnlocked: isSolved,
            frameworkUnlocked: isSolved && (contract.frameworks ?? []).includes("nestjs"),
            latestSubmission: submission === null ? null : submissionViewOf(submission),
        }
    }

    /**
     * Asks the learner's online device to boot the lab: unpack the tarball, compose up, seed when asked and the first run.
     */
    start(learnerId: string, courseId: string, lessonId: string, dir?: string): Promise<CourseLabRequested> {
        if (dir !== undefined && !labDirValid(dir)) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        return this.request(learnerId, courseId, lessonId, "boot", undefined, dir)
    }

    /** Asks the learner's online device to run the visible tests with the chaos switches that are on. */
    runTests(learnerId: string, courseId: string, lessonId: string): Promise<CourseLabRequested> {
        return this.request(learnerId, courseId, lessonId, "test", undefined)
    }

    /** Asks the learner's online device to turn exactly these chaos switches on and run the visible tests again. */
    setChaos(
        learnerId: string,
        courseId: string,
        lessonId: string,
        chaosIds: ReadonlyArray<string>,
    ): Promise<CourseLabRequested> {
        return this.request(learnerId, courseId, lessonId, "chaos", chaosIds)
    }

    /**
     * Creates a submission and asks the learner's online device to grade it on a clean checkout of its committed sha.
     */
    async submit(
        submitter: CourseLabSubmitter,
        courseId: string,
        lessonId: string,
        submission: CourseLabSubmission,
    ): Promise<CourseLabSubmitted> {
        const { learnerId, accessToken } = submitter
        if (!submissionValid(submission)) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        const contract = await this.requireLab(learnerId, courseId, lessonId)
        if (!(await this.cases.allGreen(accessToken, lessonId)))
            throw new RelayError({ code: RelayErrorCode.LabCasesNotGreen })
        const [hiddenIds, hidden] = await Promise.all([
            this.contracts.getHiddenTestIds(courseId, lessonId),
            this.contracts.getHiddenFiles(courseId, lessonId),
        ])
        const { grading } = contract
        if (hiddenIds.length === 0 || grading === null) throw new RelayError({ code: RelayErrorCode.LabNotFound })
        if (!hiddenFilesValid(hidden, grading)) throw new RelayError({ code: RelayErrorCode.Unavailable })
        const device = await this.onlineDevice(learnerId)
        const deviceRow = await this.entityManager.findOne(RelayDeviceEntity, {
            where: { deviceId: device.id, status: "active" },
        })
        if ((deviceRow?.publicKey ?? null) === null) throw new RelayError({ code: RelayErrorCode.DeviceKeyMissing })
        const nonce = nonceOf()
        const seedOrder = seedOrderOf(hiddenIds)
        const submissionId = await this.createRunningSubmission(
            learnerId,
            { courseId, lessonId },
            device.id,
            nonce,
            seedOrder,
            submission,
        )
        try {
            const state = await this.stateOf(learnerId, courseId, lessonId)
            const filesSnap = filesSnapshotOf(state?.files)
            const testsSnap = testsSnapshotOf(state?.tests)
            const grade = gradeSectionOf({
                submissionId,
                nonce,
                command: grading.command,
                report: grading.report,
                seedOrder,
                commit: filesSnap?.commit ?? testsSnap?.commit ?? null,
                hidden,
            })
            const links = await this.linksOf(learnerId, { courseId, lessonId }, contract)
            const lab = labSectionOf({ courseId, lessonId }, contract, links, "grade", state?.chaosOn ?? [], grade)
            const manifest = await this.feed.labManifest({ learnerId, deviceId: device.id }, lab)
            return { submissionId, device: device.name, action: "grade", manifestId: manifest.body.manifestId }
        } catch (cause) {
            await this.entityManager.update(
                RelayLabSubmissionEntity,
                { id: submissionId, status: "running" },
                { status: "rejected", rejectReason: "push-failed", gradedAt: this.clock.now() },
            )
            throw cause
        }
    }

    private createRunningSubmission(
        learnerId: string,
        ids: LabIds,
        deviceId: string,
        nonce: string,
        seedOrder: ReadonlyArray<string>,
        submission: CourseLabSubmission,
    ): Promise<string> {
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager): Promise<string> => {
            await advisoryXactLock(manager, `relay-lab:${learnerId}:${ids.courseId}:${ids.lessonId}`)
            const open = await manager
                .createQueryBuilder(RelayLabSubmissionEntity, "s")
                .setLock("pessimistic_write")
                .where("s.learnerId = :learnerId", { learnerId })
                .andWhere("s.courseId = :courseId", { courseId: ids.courseId })
                .andWhere("s.lessonId = :lessonId", { lessonId: ids.lessonId })
                .andWhere("s.status IN (:...statuses)", { statuses: ["queued", "running"] })
                .orderBy("s.createdAt", "DESC")
                .addOrderBy("s.id", "ASC")
                .getMany()
            if (open.some((row) => now.getTime() - row.createdAt.getTime() < LAB_SUBMISSION_TIMEOUT_MS))
                throw new RelayError({ code: RelayErrorCode.LabSubmissionRunning })
            if (open.length > 0) {
                await manager.update(
                    RelayLabSubmissionEntity,
                    { id: In(open.map((row) => row.id)), status: In(["queued", "running"]) },
                    { status: "rejected", rejectReason: "timed-out", gradedAt: now },
                )
            }
            const inserted = await manager
                .createQueryBuilder(RelayLabSubmissionEntity, "s")
                .insert()
                .values({
                    learnerId,
                    courseId: ids.courseId,
                    lessonId: ids.lessonId,
                    nonce,
                    seedOrder: [...seedOrder],
                    status: "queued",
                    hintsOpened: submission.hintsOpened,
                    timeSpentMs: submission.timeSpentMs,
                    deviceId,
                    createdAt: now,
                })
                .returning(["id"])
                .execute()
            const createdId = extractInsertedId(inserted.raw)
            if (createdId === null) throw new RelayError({ code: RelayErrorCode.Unavailable })
            await manager.update(RelayLabSubmissionEntity, { id: createdId, status: "queued" }, { status: "running" })
            return createdId
        })
    }

    /**
     * Stores one lab upload of the device (`lab.boot`, `lab.tests`, `lab.files` or `lab.grade`) once per client event id.
     */
    async upload(device: DevicePrincipal, upload: RelayUpload): Promise<UploadReceipt> {
        const ids = labIdsOfTask(upload.taskId)
        if (!uploadValid(upload) || ids === null) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        const contract = await this.contracts.getContract(ids.courseId, ids.lessonId)
        if (contract === null) throw new RelayError({ code: RelayErrorCode.LabNotFound })
        if (upload.kind === "lab.files" && !filesAllowed(upload, contract))
            throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        const hiddenIds =
            upload.kind === "lab.grade" ? await this.contracts.getHiddenTestIds(ids.courseId, ids.lessonId) : []
        const deviceRow =
            upload.kind === "lab.grade"
                ? await this.entityManager.findOne(RelayDeviceEntity, {
                      where: { deviceId: device.deviceId, status: "active" },
                  })
                : null
        const now = this.clock.now()
        await this.entityManager.transaction(async (manager): Promise<void> => {
            const stored = await manager
                .createQueryBuilder(RelayLabEventEntity, "e")
                .insert()
                .values({ deviceId: device.deviceId, eventId: upload.eventId, createdAt: now })
                .orIgnore()
                .returning(["event_id"])
                .execute()
            if (!Array.isArray(stored.raw) || stored.raw.length === 0) return
            if (upload.kind === "lab.boot" && upload.boot !== undefined)
                await this.applyBoot(manager, device, ids, upload.boot, now)
            if (upload.kind === "lab.tests" && upload.labTests !== undefined)
                await this.applyTests(manager, device, ids, contract, upload.labTests, now)
            if (upload.kind === "lab.files" && upload.labFiles !== undefined)
                await this.applyFiles(manager, device, ids, upload.labFiles, now)
            if (upload.kind === "lab.grade" && upload.grade !== undefined)
                await this.applyGrade(manager, device, upload.grade, ids, hiddenIds, deviceRow?.publicKey ?? null, now)
        })
        await this.hub.publish(relayDeviceTopic(device.learnerId, device.deviceId), {
            id: `ack:${upload.eventId}`,
            type: "ack",
            eventId: upload.eventId,
        })
        return { eventId: upload.eventId, accepted: true }
    }

    private async lockAndFindState(
        manager: EntityManager,
        device: DevicePrincipal,
        ids: LabIds,
    ): Promise<RelayLabStateEntity | null> {
        await advisoryXactLock(manager, `relay-lab-state:${device.learnerId}:${ids.courseId}:${ids.lessonId}`)
        return manager.findOne(RelayLabStateEntity, {
            where: { learnerId: device.learnerId, courseId: ids.courseId, lessonId: ids.lessonId },
        })
    }

    private async applyBoot(
        manager: EntityManager,
        device: DevicePrincipal,
        ids: LabIds,
        boot: RelayLabBootFacts,
        now: Date,
    ): Promise<void> {
        const existing = await this.lockAndFindState(manager, device, ids)
        const reset = boot.stage === "machine" && boot.status === "running"
        const stageEntry: Record<string, unknown> = { [boot.stage]: bootViewOf(boot, now) }
        const mergedBoot = reset || existing === null ? stageEntry : { ...existing.boot, ...stageEntry }
        const entity = Object.assign(existing ?? new RelayLabStateEntity(), {
            learnerId: device.learnerId,
            courseId: ids.courseId,
            lessonId: ids.lessonId,
            deviceId: device.deviceId,
            boot: mergedBoot,
            chaosOn: existing?.chaosOn ?? [],
            updatedAt: now,
        })
        await manager.save(RelayLabStateEntity, entity)
    }

    private async applyTests(
        manager: EntityManager,
        device: DevicePrincipal,
        ids: LabIds,
        contract: RelayLabContract,
        labTests: NonNullable<RelayUpload["labTests"]>,
        now: Date,
    ): Promise<void> {
        const existing = await this.lockAndFindState(manager, device, ids)
        const known = new Set(contract.tests.map((test) => test.id))
        const chaos = new Set(contract.chaos.map((each) => each.id))
        const entity = Object.assign(existing ?? new RelayLabStateEntity(), {
            learnerId: device.learnerId,
            courseId: ids.courseId,
            lessonId: ids.lessonId,
            deviceId: device.deviceId,
            boot: existing?.boot ?? {},
            tests: {
                commit: labTests.commit,
                tests: labTests.tests.filter((test) => known.has(test.id)),
            },
            chaosOn: labTests.chaosOn.filter((id) => chaos.has(id)),
            lastSyncedAt: now,
            updatedAt: now,
        })
        await manager.save(RelayLabStateEntity, entity)
    }

    private async applyFiles(
        manager: EntityManager,
        device: DevicePrincipal,
        ids: LabIds,
        labFiles: NonNullable<RelayUpload["labFiles"]>,
        now: Date,
    ): Promise<void> {
        const existing = await this.lockAndFindState(manager, device, ids)
        const held = filesSnapshotOf(existing?.files)
        const entity = Object.assign(existing ?? new RelayLabStateEntity(), {
            learnerId: device.learnerId,
            courseId: ids.courseId,
            lessonId: ids.lessonId,
            deviceId: device.deviceId,
            boot: existing?.boot ?? {},
            files: {
                commit: labFiles.commit,
                files: mergedLabFilesOf(held?.files ?? [], labFiles.files),
            },
            chaosOn: existing?.chaosOn ?? [],
            lastSyncedAt: now,
            updatedAt: now,
        })
        await manager.save(RelayLabStateEntity, entity)
    }

    /** Applies a grading result to its submission: graded when the verdict accepts it, rejected with its reason otherwise. */
    private async applyGrade(
        manager: EntityManager,
        device: DevicePrincipal,
        facts: RelayLabGradeFacts,
        ids: LabIds,
        hiddenIds: ReadonlyArray<string>,
        deviceKey: string | null,
        now: Date,
    ): Promise<void> {
        const submission = await manager
            .createQueryBuilder(RelayLabSubmissionEntity, "s")
            .setLock("pessimistic_write")
            .where("s.id = :id", { id: facts.submissionId })
            .limit(1)
            .getOne()
        if (submission?.courseId !== ids.courseId || submission.lessonId !== ids.lessonId)
            throw new RelayError({ code: RelayErrorCode.GradeRejected })
        const verdict = gradeVerdictOf({
            facts,
            submission: { learnerId: submission.learnerId, nonce: submission.nonce, status: submission.status },
            deviceLearnerId: device.learnerId,
            deviceKey,
            hiddenIds,
        })
        if (verdict.kind === "foreign") throw new RelayError({ code: RelayErrorCode.GradeRejected })
        if (verdict.kind === "rejected") {
            if (verdict.reason !== "not-running")
                await manager.update(
                    RelayLabSubmissionEntity,
                    { id: submission.id, status: "running" },
                    { status: "rejected", rejectReason: verdict.reason, gradedAt: now },
                )
            return
        }
        await manager.update(
            RelayLabSubmissionEntity,
            { id: submission.id, status: "running" },
            {
                status: "graded",
                commitSha: facts.commit,
                tests: facts.tests.map((test) => ({ id: test.id, passed: test.passed, durationMs: test.durationMs })),
                passed: verdict.passed,
                gradedAt: now,
            },
        )
    }

    /** Signs and pushes the manifest of one action to the learner's online device. */
    private async request(
        learnerId: string,
        courseId: string,
        lessonId: string,
        action: LabAction,
        chaosIds: ReadonlyArray<string> | undefined,
        learnerDir?: string,
    ): Promise<CourseLabRequested> {
        const contract = await this.requireLab(learnerId, courseId, lessonId)
        const chaosOn =
            chaosIds === undefined
                ? ((await this.stateOf(learnerId, courseId, lessonId))?.chaosOn ?? [])
                : chaosOnOf(contract, chaosIds)
        if (chaosOn === null) throw new RelayError({ code: RelayErrorCode.PayloadInvalid })
        const device = await this.onlineDevice(learnerId)
        const links = await this.linksOf(learnerId, { courseId, lessonId }, contract)
        const lab = labSectionOf({ courseId, lessonId }, contract, links, action, chaosOn, undefined, learnerDir)
        const manifest = await this.feed.labManifest({ learnerId, deviceId: device.id }, lab)
        return { device: device.name, action, manifestId: manifest.body.manifestId }
    }

    /** The tarball of one cut of the lab for the paired device that asks. */
    async archive(device: DevicePrincipal, courseId: string, lessonId: string, cut: RelayLabCut): Promise<LabArchive> {
        const contract = await this.requireLab(device.learnerId, courseId, lessonId)
        if (cutNeedsSolved(cut) && !(await this.isSolved(device.learnerId, courseId, lessonId)))
            throw new RelayError({ code: RelayErrorCode.LabSolutionLocked })
        const archive = await this.archiveOf({ courseId, lessonId }, contract, cut)
        if (archive === null) throw new RelayError({ code: RelayErrorCode.LabNotFound })
        return archive
    }

    private async linksOf(learnerId: string, ids: LabIds, contract: RelayLabContract): Promise<LabLinks> {
        const [bugs, solved] = await Promise.all([
            this.archiveOf(ids, contract, "bugs"),
            this.isSolved(learnerId, ids.courseId, ids.lessonId),
        ])
        if (bugs === null) throw new RelayError({ code: RelayErrorCode.LabNotFound })
        const [solution, nestjs] = solved
            ? await Promise.all([
                  this.archiveOf(ids, contract, "solution"),
                  this.archiveOf(ids, contract, "framework:nestjs"),
              ])
            : [null, null]
        return {
            source: labSourceOf(ids, "bugs", bugs),
            ...(solution === null ? {} : { solution: labSourceOf(ids, "solution", solution) }),
            ...(nestjs === null ? {} : { framework: { nestjs: labSourceOf(ids, "framework:nestjs", nestjs) } }),
        }
    }

    private async archiveOf(ids: LabIds, contract: RelayLabContract, cut: RelayLabCut): Promise<LabArchive | null> {
        return labArchiveOf(contract, await this.contracts.getLabFiles(ids.courseId, ids.lessonId, cut))
    }

    private async isSolved(learnerId: string, courseId: string, lessonId: string): Promise<boolean> {
        const count = await this.entityManager.count(RelayLabSubmissionEntity, {
            where: { learnerId, courseId, lessonId, status: "graded", passed: true },
        })
        return count > 0
    }

    private async requireLab(learnerId: string, courseId: string, lessonId: string): Promise<RelayLabContract> {
        if (!labIdValid(courseId) || !labIdValid(lessonId)) throw new RelayError({ code: RelayErrorCode.LabNotFound })
        if (!(await this.mayOpenLab(learnerId, lessonId)))
            throw new RelayError({ code: RelayErrorCode.LabPremiumRequired })
        const contract = await this.contracts.getContract(courseId, lessonId)
        if (contract === null) throw new RelayError({ code: RelayErrorCode.LabNotFound })
        return contract
    }

    private async mayOpenLab(learnerId: string, lessonId: string): Promise<boolean> {
        if (await this.entitlement.getHasActiveEntitlement(learnerId)) return true
        return (await this.contracts.getIsFreeLesson(lessonId)) === true
    }

    private async onlineDevice(learnerId: string): Promise<RelayDevice> {
        const device = (await this.devices.devices(learnerId)).find((each) => each.online)
        if (device === undefined) throw new RelayError({ code: RelayErrorCode.DeviceOffline })
        return device
    }

    private stateOf(learnerId: string, courseId: string, lessonId: string): Promise<RelayLabStateEntity | null> {
        return this.entityManager.findOne(RelayLabStateEntity, { where: { learnerId, courseId, lessonId } })
    }
}

const filesAllowed = (upload: RelayUpload, contract: RelayLabContract): boolean =>
    (upload.labFiles?.files ?? []).every((file) => contract.files.includes(file.path))

const submissionValid = (submission: CourseLabSubmission): boolean =>
    Number.isSafeInteger(submission.hintsOpened) &&
    submission.hintsOpened >= 0 &&
    submission.hintsOpened <= HINTS_MAX &&
    Number.isSafeInteger(submission.timeSpentMs) &&
    submission.timeSpentMs >= 0 &&
    submission.timeSpentMs <= TIME_SPENT_MAX_MS

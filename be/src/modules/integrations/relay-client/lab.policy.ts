import type {
    LabAction,
    LabChaos,
    LabGrade,
    LabHiddenFile,
    LabSection,
    LabSeedCommand,
    LabSource,
    LabTestConfig,
} from "./lab.contracts"
import { isRecord } from "./json.mapper"
import { isLessonId, isSafePath } from "./lesson.policy"

const COMMIT = /^[0-9a-f]{40}$/u
const SHA256 = /^[0-9a-f]{64}$/u
const SERVICE = /^[a-z0-9][a-z0-9._-]*$/u
const TEXT_ID = /^[A-Za-z0-9._:-]{1,120}$/u
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/u
const COMMAND = /^[^\r\n\0]{1,400}$/u
const MAX_FILES = 64
const MAX_GRADE_BYTES = 1_048_576

/** The marker of the per-scenario command template, replaced by one scenario id. */
export const SCENARIO_ID_MARKER = "{id}"

interface SizedHiddenFile extends LabHiddenFile {
    readonly bytes: number
}

interface OptionalSeed {
    readonly seed?: LabSeedCommand
}

/** One chaos command to execute when transitioning between chaos sets. */
export interface ChaosStep {
    /** Id of the chaos switch this step turns on or off. */
    readonly id: string
    /** "on" runs the step to break the lab; "off" runs it to restore it. */
    readonly turn: "on" | "off"
    /** Shell command that is executed for this step. */
    readonly command: string
}

const labActionOf = (value: unknown): LabAction | null => {
    if (value === "boot" || value === "test" || value === "chaos" || value === "grade") return value
    return null
}

const isTimeout = (value: unknown): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value > 0

/** True for a path the lab may touch: relative, safe for a shell, inside its folder and not git's own. */
export const isLabPath = (value: unknown): value is string =>
    isSafePath(value) && value !== ".git" && !value.startsWith(".git/")

const listOf = <T>(value: unknown, test: (item: unknown) => item is T): ReadonlyArray<T> | null => {
    if (!Array.isArray(value)) return null
    const items: Array<T> = []
    for (const item of Array.from(value)) {
        if (!test(item)) return null
        items.push(item)
    }
    return items
}

const isId = (value: unknown): value is string => typeof value === "string" && isLessonId(value)
const isService = (value: unknown): value is string => typeof value === "string" && SERVICE.test(value)
const isTextId = (value: unknown): value is string => typeof value === "string" && TEXT_ID.test(value)
const isCommand = (value: unknown): value is string => typeof value === "string" && COMMAND.test(value.trim())

/** The route StarCi serves a lab cut from: the only place a lab tarball is ever fetched from, with the device token. */
export const labSourcePathOf = (courseId: string, lessonId: string, cut: "bugs" | "solution"): string =>
    `/api/relay/courses/${courseId}/${lessonId}/${cut}.tgz`

const chaosOf = (value: unknown): LabChaos | null => {
    if (!isRecord(value)) return null
    const { id, on, off } = value
    return isId(id) && isCommand(on) && isCommand(off) ? { id, on, off } : null
}

const sourceOf = (value: unknown, expectedUrl: string): LabSource | null => {
    if (!isRecord(value)) return null
    const { url, sha256, commit } = value
    if (url !== expectedUrl) return null
    if (typeof sha256 !== "string" || !SHA256.test(sha256)) return null
    if (typeof commit !== "string" || !COMMIT.test(commit)) return null
    return { url, sha256, commit }
}

const hiddenOf = (value: unknown): SizedHiddenFile | null => {
    if (!isRecord(value) || !isLabPath(value.path)) return null
    const { sha256, content } = value
    if (typeof sha256 !== "string" || !SHA256.test(sha256)) return null
    if (typeof content !== "string" || !BASE64.test(content)) return null
    return { path: value.path, sha256, content, bytes: Buffer.from(content, "base64").length }
}

const gradeOf = (value: unknown): LabGrade | null => {
    if (!isRecord(value)) return null
    const { submissionId, nonce, command } = value
    if (!isTextId(submissionId) || !isTextId(nonce) || !isCommand(command)) return null
    const { report } = value
    if (report !== undefined && !isLabPath(report)) return null
    const seedOrder = listOf(value.seedOrder, isTextId)
    const rawFiles: unknown = value.files
    if (seedOrder === null || seedOrder.length === 0 || !Array.isArray(rawFiles) || rawFiles.length > MAX_FILES) {
        return null
    }
    const files = Array.from(rawFiles).map((file) => hiddenOf(file))
    if (files.includes(null)) return null
    const read = files.filter((file): file is SizedHiddenFile => file !== null)
    if (read.reduce((sum, file) => sum + file.bytes, 0) > MAX_GRADE_BYTES) return null
    return {
        submissionId,
        nonce,
        command,
        ...(report === undefined ? {} : { report }),
        seedOrder,
        files: read.map(({ path, sha256: hash, content }) => ({ path, sha256: hash, content })),
    }
}

const parseSeed = (value: unknown): OptionalSeed | null => {
    if (value === undefined) return {}
    if (!isRecord(value) || !isCommand(value.command) || !isTimeout(value.timeoutMs)) return null
    return { seed: { command: value.command, timeoutMs: value.timeoutMs } }
}

const parseLabTest = (value: unknown): LabTestConfig | null => {
    if (!isRecord(value)) return null
    const { command, scenario, report, timeoutMs, install } = value
    if (!isCommand(command) || !isCommand(scenario) || !scenario.includes(SCENARIO_ID_MARKER)) return null
    if (!isLabPath(report) || !isTimeout(timeoutMs)) return null
    if (install !== undefined && !isCommand(install)) return null
    return { command, scenario, report, timeoutMs, ...(install === undefined ? {} : { install }) }
}

interface ParsedChaosList {
    readonly chaos: ReadonlyArray<LabChaos>
    readonly chaosOn: ReadonlyArray<string>
}

const parseChaosList = (rawChaos: unknown, rawChaosOn: unknown): ParsedChaosList | null => {
    if (!Array.isArray(rawChaos)) return null
    const parsed = Array.from(rawChaos).map((item) => chaosOf(item))
    const chaosOn = listOf(rawChaosOn, isId)
    if (parsed.includes(null) || chaosOn === null) return null
    const chaos = parsed.filter((item): item is LabChaos => item !== null)
    if (!chaosOn.every((id) => chaos.some((item) => item.id === id))) return null
    return { chaos, chaosOn }
}

/** The task id a lab manifest is for. */
export const labTaskIdOf = (lab: Pick<LabSection, "courseId" | "lessonId">): string =>
    `course:${lab.courseId}/${lab.lessonId}`

/** The lab section of a payload: undefined when absent, null when present but malformed in any part. */
export const labOf = (value: unknown): LabSection | null | undefined => {
    if (value === undefined) return undefined
    if (!isRecord(value)) return null
    const { courseId, lessonId, dir, compose, project } = value
    const action = labActionOf(value.action)
    if (!isId(courseId) || !isId(lessonId) || !isLabPath(dir) || !isLabPath(compose) || !isId(project) || action === null) {
        return null
    }
    const source = sourceOf(value.source, labSourcePathOf(courseId, lessonId, "bugs"))
    const solution =
        value.solution === undefined
            ? undefined
            : sourceOf(value.solution, labSourcePathOf(courseId, lessonId, "solution"))
    const test = parseLabTest(value.test)
    const seed = parseSeed(value.seed)
    const services = listOf(value.services, isService)
    const files = listOf(value.files, isLabPath)
    const chaosGroup = parseChaosList(value.chaos, value.chaosOn)
    if (
        source === null ||
        solution === null ||
        test === null ||
        seed === null ||
        services === null ||
        files === null ||
        files.length > MAX_FILES ||
        chaosGroup === null
    ) {
        return null
    }
    if (value.learnerDir !== undefined && typeof value.learnerDir !== "string") return null
    const grade = value.grade === undefined ? undefined : gradeOf(value.grade)
    if (grade === null || (action === "grade") !== (grade !== undefined)) return null
    return {
        courseId,
        lessonId,
        source,
        ...(solution === undefined ? {} : { solution }),
        ...(value.learnerDir === undefined ? {} : { learnerDir: value.learnerDir }),
        dir,
        compose,
        project,
        services,
        ...seed,
        test,
        files,
        chaos: chaosGroup.chaos,
        chaosOn: chaosGroup.chaosOn,
        action,
        ...(grade === undefined ? {} : { grade }),
    }
}

/** What turning the chaos on and off takes, in order. */
export const chaosStepsOf = (
    lab: Pick<LabSection, "chaos">,
    before: ReadonlyArray<string>,
    after: ReadonlyArray<string>,
): ReadonlyArray<ChaosStep> => [
    ...lab.chaos
        .filter((item) => before.includes(item.id) && !after.includes(item.id))
        .map((item) => ({ id: item.id, turn: "off" as const, command: item.off })),
    ...lab.chaos
        .filter((item) => after.includes(item.id) && !before.includes(item.id))
        .map((item) => ({ id: item.id, turn: "on" as const, command: item.on })),
]

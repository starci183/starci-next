import { createHash, createPublicKey, randomBytes, randomInt, timingSafeEqual, verify } from "node:crypto"
import type { RelayUpload } from "./relay-feed.contracts"
import { commitOf } from "./relay-harness-manifest.policy"
import { labFactsValid, packDeterministicTarGz } from "./relay-lab-archive.policy"
import type {
    CourseLabBootView,
    LabAction,
    LabGradeRejection,
    ManifestLab,
    ManifestLabFramework,
    ManifestLabGrade,
    ManifestLabSource,
    RelayLabContract,
    RelayLabCut,
    RelayLabFile,
    RelayLabFileFact,
    RelayLabGradeFacts,
    RelayLabGrading,
    RelayLabHiddenFile,
} from "./relay-lab.contracts"

/** The prefix of the task id of a lab: `course:<courseId>/<lessonId>`. */
export const LAB_TASK_PREFIX = "course:"

/** The longest text of one mirrored file the relay keeps, in bytes (64 KiB); a larger file arrives with no text. */
export const LAB_FILE_TEXT_MAX_BYTES = 65_536

/** The most log lines the web reads per service. */
export const LAB_LOG_TAIL_LINES = 200

/** How many log events the relay reads of one lab to build the tails. */
export const LAB_LOG_EVENTS_MAX = 400

/** How long a submission may stay running before a new one replaces it, in milliseconds (15 minutes). */
export const LAB_SUBMISSION_TIMEOUT_MS = 900_000

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/u
const HEX_40 = /^[0-9a-f]{40}$/u
const PATH_MAX = 300
const HIDDEN_FILES_MAX_BYTES = 2_000_000
const ARCHIVE_FILES_MAX = 2000
const ARCHIVE_MAX_BYTES = 50 * 1024 * 1024

/** Course and lesson id pair identifying a lab task. */
export interface LabTaskIds {
    /** Course the lab belongs to: the first part of the task id `course:<courseId>/<lessonId>`. */
    readonly courseId: string
    /** Lesson within that course: the second part of the lab task id. */
    readonly lessonId: string
}

/** Input to `gradeSectionOf` for building a grading manifest section. */
export interface GradeSectionParams {
    /** Id of the learner's submission being graded, bound into the signed section. */
    readonly submissionId: string
    /** Nonce tying the verdict to this grading request, so a stale verdict cannot be replayed. */
    readonly nonce: string
    /** Exact grading command the CLI runs against the submission. */
    readonly command: string
    /** Order in which the hidden test seeds are applied; a fixed order keeps grading repeatable. */
    readonly seedOrder: ReadonlyArray<string>
    /** Commit of the submission being graded, or null when the submission has none. */
    readonly commit: string | null
    /** Path of the report the grading command writes; absent means the default report path. */
    readonly report?: string | undefined
    /** Hidden test files the grader restores before it runs the command. */
    readonly hidden: ReadonlyArray<RelayLabHiddenFile>
}

/** Minimal submission fields needed to evaluate a grading verdict. */
export interface GradeSubmissionFacts {
    /** Learner who made the submission; the verdict must match this learner. */
    readonly learnerId: string
    /** Nonce the submission was issued with, to compare against the grading request. */
    readonly nonce: string
    /** Current status of the submission, such as queued, running, graded or rejected. */
    readonly status: string
}

/** Outcome of a cryptographic verification step that records its cause on failure. */
interface VerifyOutcome {
    readonly ok: boolean
    readonly cause?: unknown
}

/** The task id of a lab: `course:<courseId>/<lessonId>`. */
export const labTaskIdOf = (courseId: string, lessonId: string): string => `${LAB_TASK_PREFIX}${courseId}/${lessonId}`

/** The course and lesson ids a `course:<courseId>/<lessonId>` task names, or null for any other task. */
export const labIdsOfTask = (taskId: string): LabTaskIds | null => {
    if (!taskId.startsWith(LAB_TASK_PREFIX)) return null
    const [courseId, lessonId, ...rest] = taskId.slice(LAB_TASK_PREFIX.length).split("/")
    if (courseId === undefined || lessonId === undefined || rest.length > 0) return null
    return SLUG.test(courseId) && SLUG.test(lessonId) ? { courseId, lessonId } : null
}

/** True when a course or lesson id could be one (a lowercase slug). */
export const labIdValid = (id: string): boolean => SLUG.test(id)

/** The compose project name of a lab, `starci-<course>-<lesson>`. */
export const labProjectOf = (courseId: string, lessonId: string): string => `starci-${courseId}-${lessonId}`

/** The route file of each cut's tarball, under `/api/relay/courses/<courseId>/<lessonId>/`. */
const ARCHIVE_FILE_OF: Readonly<Record<RelayLabCut, string>> = {
    bugs: "bugs.tgz",
    solution: "solution.tgz",
    "framework:nestjs": "framework/nestjs.tgz",
}

/**
 * The route of a lab cut's tarball on the StarCi origin, which the device fetches with its token: `bugs.tgz`, `solution.tgz` or
 * `framework/nestjs.tgz`.
 */
export const labArchivePathOf = (courseId: string, lessonId: string, cut: RelayLabCut): string =>
    `/api/relay/courses/${courseId}/${lessonId}/${ARCHIVE_FILE_OF[cut]}`

/** True for a cut a learner may fetch only once a submission of theirs passed: every cut but the lesson branch. */
export const cutNeedsSolved = (cut: RelayLabCut): boolean => cut !== "bugs"

/** The download name of a cut's tarball: `<lessonId>-bugs.tgz`, `<lessonId>-solution.tgz` or `<lessonId>-nestjs.tgz`. */
export const labArchiveNameOf = (lessonId: string, cut: RelayLabCut): string =>
    `${lessonId}-${cut === "framework:nestjs" ? "nestjs" : cut}.tgz`

/** The longest folder text a learner may name for the lab, in characters. */
export const LAB_DIR_MAX = 260

/**
 * True when a text can be the folder a learner names for the lab: one to 260 characters, no control character (a newline included) and
 * not blank. It is only a path text the machine reads; the relay never opens, joins or runs it.
 */
export const labDirValid = (dir: string): boolean =>
    dir.length > 0 && dir.length <= LAB_DIR_MAX && dir.trim() !== "" && !/\p{Cc}/u.test(dir)

/** The tarball of a lab cut with the commit it was cut at. */
export interface LabArchive {
    /** The gzip-compressed ustar archive bytes. */
    readonly content: Buffer
    /** The lowercase hex SHA-256 of `content`. */
    readonly sha256: string
    /** The commit it was cut at (40 hex). */
    readonly commit: string
}

/** True for a path a tarball may hold: relative, posix, no empty or `..` segment, not git's own and not a `hidden/` folder. */
const archivePathValid = (path: string): boolean =>
    path !== "" &&
    path.length <= PATH_MAX &&
    !path.startsWith("/") &&
    !path.includes("\\") &&
    !path.split("/").some((part) => part === ".." || part === "" || part === ".git") &&
    path.split("/")[0] !== "hidden"

/**
 * The deterministic tarball of a lab cut (the same cut as a lesson's source, so the same bytes always make the same hash the manifest
 * signs): files sorted by path, relative safe paths only. Null when the cut is empty, holds an unsafe or repeated path or is too large,
 * so a broken lab refuses to sign instead of shipping half of itself. The commit is the contract's, else a stable hash of the tarball.
 */
export const labArchiveOf = (contract: RelayLabContract, files: ReadonlyArray<RelayLabFile>): LabArchive | null => {
    const sound =
        files.length > 0 &&
        files.length <= ARCHIVE_FILES_MAX &&
        files.every((file) => archivePathValid(file.path)) &&
        new Set(files.map((file) => file.path)).size === files.length
    if (!sound) return null
    const sorted = files.toSorted((left, right) => byCodeUnit(left.path, right.path))
    const archive = packDeterministicTarGz(sorted)
    if (archive.content.length > ARCHIVE_MAX_BYTES) return null
    return { ...archive, commit: commitOf(contract.commit ?? archive.sha256) }
}

/** The link a manifest signs for a tarball: its route, its hash and its commit. */
export const labSourceOf = (ids: LabTaskIds, cut: RelayLabCut, archive: LabArchive): ManifestLabSource => ({
    url: labArchivePathOf(ids.courseId, ids.lessonId, cut),
    sha256: archive.sha256,
    commit: archive.commit,
})

/** The tarballs a lab manifest links: the lesson branch always, the solution and the framework version only once a submission passed. */
export interface LabLinks {
    /** The lesson branch (`bugs`). */
    readonly source: ManifestLabSource
    /** The solution, present only when it is unlocked. */
    readonly solution?: ManifestLabSource
    /** The NestJS version, present only when it is unlocked and the lab has one. */
    readonly framework?: ManifestLabFramework
}

/**
 * The lab section of a manifest: the contract with the links, the action, the chaos that is on and, for a grading, its section; the
 * folder the learner chose is passed through unchanged.
 */
export const labSectionOf = (
    ids: LabTaskIds,
    contract: RelayLabContract,
    links: LabLinks,
    action: LabAction,
    chaosOn: ReadonlyArray<string>,
    grade?: ManifestLabGrade,
    learnerDir?: string,
): ManifestLab => ({
    courseId: ids.courseId,
    lessonId: ids.lessonId,
    source: links.source,
    ...(links.solution === undefined ? {} : { solution: links.solution }),
    ...(links.framework === undefined ? {} : { framework: links.framework }),
    dir: contract.dir,
    ...(learnerDir === undefined ? {} : { learnerDir }),
    compose: contract.compose,
    project: contract.project,
    services: [...contract.services],
    test: {
        command: contract.test.command,
        scenario: contract.test.scenario,
        report: contract.test.report,
        timeoutMs: contract.test.timeoutMs,
        ...(contract.test.install === undefined ? {} : { install: contract.test.install }),
    },
    files: [...contract.files],
    chaos: contract.chaos.map((each) => ({ id: each.id, on: each.on, off: each.off })),
    chaosOn: [...chaosOn],
    action,
    ...(grade === undefined ? {} : { grade }),
})

/** The chaos ids a request names, de-duplicated in the contract's order; null when one names no switch of the lab. */
export const chaosOnOf = (
    contract: RelayLabContract,
    requested: ReadonlyArray<string>,
): ReadonlyArray<string> | null => {
    const known = new Set(contract.chaos.map((each) => each.id))
    if (!requested.every((id) => known.has(id))) return null
    const wanted = new Set(requested)
    return contract.chaos.map((each) => each.id).filter((id) => wanted.has(id))
}

/** The grading section of a manifest: the hidden files as base64 and the random order, bound to the nonce. */
export const gradeSectionOf = (params: GradeSectionParams): ManifestLabGrade => ({
    submissionId: params.submissionId,
    nonce: params.nonce,
    command: params.command,
    seedOrder: [...params.seedOrder],
    commit: params.commit,
    ...(params.report === undefined ? {} : { report: params.report }),
    files: params.hidden.map((file) => ({
        path: file.path,
        sha256: file.sha256,
        content: Buffer.from(file.text, "utf8").toString("base64"),
    })),
})

/** True when a relative path lies strictly under a folder (`into` with or without its trailing slash). */
const underFolder = (path: string, into: string): boolean => {
    const folder = into.endsWith("/") ? into : `${into}/`
    return path.startsWith(folder) && path.length > folder.length
}

const digestsEqual = (left: string, right: string): boolean => {
    const leftBuf = Buffer.from(left, "utf8")
    const rightBuf = Buffer.from(right, "utf8")
    return leftBuf.length === rightBuf.length && timingSafeEqual(leftBuf, rightBuf)
}

/**
 * True when the hidden files are sound: relative paths each under the lab's `grading.into`, hashes that match their text, and a size the
 * manifest can carry. A lab with no grading has no hidden file to send.
 */
export const hiddenFilesValid = (hidden: ReadonlyArray<RelayLabHiddenFile>, grading: RelayLabGrading | null): boolean =>
    grading !== null &&
    hidden.reduce((sum, file) => sum + Buffer.byteLength(file.text, "utf8"), 0) <= HIDDEN_FILES_MAX_BYTES &&
    hidden.every(
        (file) =>
            file.path.length <= PATH_MAX &&
            !file.path.startsWith("/") &&
            !file.path.includes("\\") &&
            !file.path.split("/").includes("..") &&
            underFolder(file.path, grading.into) &&
            digestsEqual(file.sha256, createHash("sha256").update(file.text, "utf8").digest("hex")),
    )

/** A random permutation of the hidden test ids (Fisher-Yates over a CSPRNG), so the run order is not guessable. */
export const seedOrderOf = (ids: ReadonlyArray<string>): Array<string> => {
    const order = [...ids]
    for (let index = order.length - 1; index > 0; index -= 1) {
        const other = randomInt(index + 1)
        const held = order[index]
        const swapped = order[other]
        if (held === undefined || swapped === undefined) continue
        order[index] = swapped
        order[other] = held
    }
    return order
}

/** 256 unpredictable bits as 64 lowercase hex characters: the nonce of one grading. */
export const nonceOf = (): string => randomBytes(32).toString("hex")

/** Six random digits, the pairing code the web issues. */
export const pairCodeOf = (): string => String(randomInt(1_000_000)).padStart(6, "0")

/** The six digits of a typed pairing code (spaces and a dash dropped), or null when it cannot be one. */
export const normalizedPairCode = (typed: string): string | null => {
    const compact = typed.replaceAll(/[\s-]/g, "")
    return /^\d{6}$/u.test(compact) ? compact : null
}

/** The one-way digest a pairing code is stored by. */
export const pairCodeDigestOf = (code: string): string =>
    createHash("sha256").update(`relay-pair:${code}`).digest("hex")

const checkDeviceKey = (publicKey: string): VerifyOutcome => {
    if (!/^[A-Za-z0-9+/]{20,120}={0,2}$/u.test(publicKey)) return { ok: false }
    try {
        const key = createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" })
        return { ok: key.asymmetricKeyType === "ed25519" }
    } catch (cause) {
        return { ok: false, cause }
    }
}

/** True when a base64 text is a SPKI Ed25519 public key. */
export const deviceKeyValid = (publicKey: string): boolean => checkDeviceKey(publicKey).ok

/** Orders two strings by code unit, the order the canonical text sorts keys in. */
const byCodeUnit = (left: string, right: string): number => {
    if (left === right) return 0
    return left < right ? -1 : 1
}

/** The canonical JSON of a value: object keys sorted, no whitespace; the text a grading result is signed over. */
export const canonicalJson = (value: unknown): string => {
    if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`
    if (value !== null && typeof value === "object") {
        const entries = Object.entries(value)
            .filter(([, member]) => member !== undefined)
            .toSorted(([left], [right]) => byCodeUnit(left, right))
        const pairs = entries.map(([key, member]) => `${JSON.stringify(key)}:${canonicalJson(member)}`).join(",")
        return `{${pairs}}`
    }
    return JSON.stringify(value)
}

/** The exact text a device signs for a grading result: the canonical JSON of `{submissionId, nonce, commit, tests}`. */
export const gradePayloadOf = (facts: RelayLabGradeFacts): string =>
    canonicalJson({
        submissionId: facts.submissionId,
        nonce: facts.nonce,
        commit: facts.commit,
        tests: facts.tests.map((test) => ({
            id: test.id,
            passed: test.passed,
            durationMs: test.durationMs,
            message: test.message,
        })),
        failure: facts.failure,
    })

const checkGradeSignature = (publicKey: string, facts: RelayLabGradeFacts): VerifyOutcome => {
    try {
        const key = createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" })
        const ok = verify(null, Buffer.from(gradePayloadOf(facts), "utf8"), key, Buffer.from(facts.signature, "base64"))
        return { ok }
    } catch (cause) {
        return { ok: false, cause }
    }
}

/** True when the signature is the device key's Ed25519 signature of the result's canonical text. */
export const gradeSignatureValid = (publicKey: string, facts: RelayLabGradeFacts): boolean =>
    checkGradeSignature(publicKey, facts).ok

/** What a grading result is checked against. */
export interface GradeCheckFacts {
    /** The uploaded result. */
    readonly facts: RelayLabGradeFacts
    /** The submission the result names. */
    readonly submission: GradeSubmissionFacts
    /** The learner the uploading device belongs to. */
    readonly deviceLearnerId: string
    /** The device's registered public key, or null. */
    readonly deviceKey: string | null
    /** The hidden test ids of the lab. */
    readonly hiddenIds: ReadonlyArray<string>
}

/** The verdict of a grading result: accepted, refused as another learner's, or rejected with its stable reason. */
export type GradeVerdict =
    | { readonly kind: "accepted"; readonly passed: boolean }
    | { readonly kind: "foreign" }
    | { readonly kind: "rejected"; readonly reason: LabGradeRejection }

/** True when the tests name every hidden id exactly once and nothing else. */
const testsMatchHidden = (facts: RelayLabGradeFacts, hiddenIds: ReadonlyArray<string>): boolean => {
    const named = facts.tests.map((test) => test.id)
    return (
        hiddenIds.length > 0 &&
        named.length === hiddenIds.length &&
        new Set(named).size === named.length &&
        hiddenIds.every((id) => named.includes(id))
    )
}

/**
 * Checks a grading result in a fixed order, so a rejection always carries the same reason: the submission is the uploading
 * learner's (else it is refused untouched), it is still running, the nonce is its own, the commit is 40 hex, the device has a key
 * and signed the canonical text, and every hidden test id appears exactly once. Passing is every test passed.
 */
export const gradeVerdictOf = (check: GradeCheckFacts): GradeVerdict => {
    const { facts, submission } = check
    if (submission.learnerId !== check.deviceLearnerId) return { kind: "foreign" }
    if (submission.status !== "running") return { kind: "rejected", reason: "not-running" }
    if (facts.nonce !== submission.nonce) return { kind: "rejected", reason: "nonce-mismatch" }
    if (!HEX_40.test(facts.commit)) return { kind: "rejected", reason: "commit-invalid" }
    if (check.deviceKey === null) return { kind: "rejected", reason: "device-key-missing" }
    if (!gradeSignatureValid(check.deviceKey, facts)) return { kind: "rejected", reason: "signature-invalid" }
    // A signed failure ends the submission with its reason: the device says it could not judge the commit, which is no result.
    if (facts.failure !== undefined) return { kind: "rejected", reason: facts.failure }
    if (!testsMatchHidden(facts, check.hiddenIds)) return { kind: "rejected", reason: "tests-mismatch" }
    return { kind: "accepted", passed: facts.tests.every((test) => test.passed) }
}

/** Where the lab stands on the web: nothing reported, stages reported, or the first run done. */
export const labPhaseOf = (
    boot: ReadonlyArray<Pick<CourseLabBootView, "stage" | "status">>,
): "setup" | "booting" | "ready" => {
    if (boot.length === 0) return "setup"
    return boot.some((each) => each.stage === "first-run" && each.status === "done") ? "ready" : "booting"
}

/**
 * The mirrored files after an upload: the incoming files replace the held ones of the same path and every other held file stays, in path
 * order. A `lab.files` upload names only the files that changed, so replacing the snapshot would wipe the rest.
 */
export const mergedLabFilesOf = (
    held: ReadonlyArray<RelayLabFileFact>,
    incoming: ReadonlyArray<RelayLabFileFact>,
): Array<RelayLabFileFact> => {
    const replaced = new Set(incoming.map((file) => file.path))
    return [...held.filter((file) => !replaced.has(file.path)), ...incoming].toSorted((left, right) =>
        byCodeUnit(left.path, right.path),
    )
}

/** The last `max` lines of a service's log chunks, which come oldest first. */
export const logTailOf = (chunks: ReadonlyArray<string>, max: number = LAB_LOG_TAIL_LINES): ReadonlyArray<string> =>
    chunks
        .join("\n")
        .split(/\r?\n/u)
        .filter((line) => line !== "")
        .slice(-max)

/** True when a text is at most 64 KiB in UTF-8 bytes. */
export const fileTextFits = (text: string): boolean => Buffer.byteLength(text, "utf8") <= LAB_FILE_TEXT_MAX_BYTES

/** True for the four upload kinds that change a lab's state instead of adding a row to the event log. */
export const isLabUploadKind = (kind: RelayUpload["kind"]): boolean =>
    kind === "lab.boot" || kind === "lab.tests" || kind === "lab.files" || kind === "lab.grade"

/**
 * True when a lab upload names a lab task and carries exactly the facts of its kind within their bounds. The base facts
 * (event id, task, run) are checked by the feed's `uploadValid`, which calls this for the four lab kinds.
 */
export const labUploadValid = (upload: RelayUpload): boolean =>
    labIdsOfTask(upload.taskId) !== null && labFactsValid(upload)

import { createHash } from "node:crypto"
import { gzipSync } from "node:zlib"
import type { RelayUpload } from "./relay-feed.contracts"
import { LAB_BOOT_STAGES, LAB_GRADE_FAILURES, type RelayLabFile } from "./relay-lab.contracts"

const TAR_BLOCK_SIZE = 512
const LAB_FILE_TEXT_MAX_BYTES = 65_536
const SAFE_NAME = /^[A-Za-z0-9._:-]{1,100}$/u
const HEX_40 = /^[0-9a-f]{40}$/u
const HEX_64 = /^[0-9a-f]{64}$/u
const DETAIL_MAX = 300
const MESSAGE_MAX = 1000
const TESTS_MAX = 200
const FILES_MAX = 40
const CHAOS_MAX = 20
const PATH_MAX = 300
const SIGNATURE_MAX = 200
const BOOT_STAGE_SET: ReadonlySet<string> = new Set(LAB_BOOT_STAGES)
const GRADE_FAILURE_SET: ReadonlySet<string> = new Set(LAB_GRADE_FAILURES)

const bootUploadValid = (upload: RelayUpload): boolean => {
    const boot = upload.boot
    return (
        boot !== undefined &&
        BOOT_STAGE_SET.has(boot.stage) &&
        ["running", "done", "failed"].includes(boot.status) &&
        boot.detail.length <= DETAIL_MAX &&
        Number.isSafeInteger(boot.durationMs) &&
        boot.durationMs >= 0 &&
        boot.durationMs <= 86_400_000
    )
}

const testsUploadValid = (upload: RelayUpload): boolean => {
    const run = upload.labTests
    return (
        run !== undefined &&
        HEX_40.test(run.commit) &&
        run.chaosOn.length <= CHAOS_MAX &&
        run.chaosOn.every((id) => SAFE_NAME.test(id)) &&
        run.tests.length <= TESTS_MAX &&
        run.tests.every(
            (test) =>
                SAFE_NAME.test(test.id) &&
                test.name.length <= PATH_MAX &&
                test.message.length <= MESSAGE_MAX &&
                Number.isSafeInteger(test.durationMs) &&
                test.durationMs >= 0 &&
                test.durationMs <= 86_400_000,
        )
    )
}

const filesUploadValid = (upload: RelayUpload): boolean => {
    const synced = upload.labFiles
    return (
        synced !== undefined &&
        HEX_40.test(synced.commit) &&
        synced.files.length <= FILES_MAX &&
        synced.files.every(
            (file) =>
                file.path.length <= PATH_MAX &&
                file.path !== "" &&
                !file.path.startsWith("/") &&
                !file.path.split("/").includes("..") &&
                HEX_64.test(file.sha256) &&
                (file.text === null || Buffer.byteLength(file.text, "utf8") <= LAB_FILE_TEXT_MAX_BYTES),
        )
    )
}

const gradeUploadValid = (upload: RelayUpload): boolean => {
    const grade = upload.grade
    return (
        grade !== undefined &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(grade.submissionId) &&
        HEX_64.test(grade.nonce) &&
        grade.signature.length > 0 &&
        grade.signature.length <= SIGNATURE_MAX &&
        (grade.failure === undefined || GRADE_FAILURE_SET.has(grade.failure)) &&
        grade.tests.length <= TESTS_MAX &&
        grade.tests.every(
            (test) =>
                SAFE_NAME.test(test.id) &&
                test.message.length <= MESSAGE_MAX &&
                Number.isSafeInteger(test.durationMs) &&
                test.durationMs >= 0 &&
                test.durationMs <= 86_400_000,
        )
    )
}

/** Validates kind-specific payload bounds for lab uploads. */
export const labFactsValid = (upload: RelayUpload): boolean => {
    if (upload.kind === "lab.boot") return bootUploadValid(upload)
    if (upload.kind === "lab.tests") return testsUploadValid(upload)
    if (upload.kind === "lab.files") return filesUploadValid(upload)
    if (upload.kind === "lab.grade") return gradeUploadValid(upload)
    return false
}

/** Deterministic gzipped tar archive bytes and digest. */
export interface TarGzArchive {
    /** Gzipped tar archive bytes, ready to upload or to hash. */
    readonly content: Buffer
    /** SHA-256 hex digest of `content`, which a manifest pins to the archive. */
    readonly sha256: string
}

const buildTarHeader = (path: string, byteLength: number, kindFlag: "0" | "x"): Buffer => {
    const block = Buffer.alloc(TAR_BLOCK_SIZE, 0)
    const slash = path.lastIndexOf("/")
    let nameField = path
    let prefixField = ""
    if (Buffer.byteLength(path) > 100 && slash > 0) {
        const candidateBase = path.slice(slash + 1)
        const candidatePrefix = path.slice(0, slash)
        if (Buffer.byteLength(candidateBase) <= 100 && Buffer.byteLength(candidatePrefix) <= 155) {
            nameField = candidateBase
            prefixField = candidatePrefix
        } else {
            nameField = path.slice(-100)
        }
    }
    block.write(nameField, 0, 100, "utf8")
    block.write("0000644\0", 100, 8, "ascii")
    block.write("0000000\0", 108, 8, "ascii")
    block.write("0000000\0", 116, 8, "ascii")
    block.write(`${byteLength.toString(8).padStart(11, "0")}\0`, 124, 12, "ascii")
    block.write("00000000000\0", 136, 12, "ascii")
    block.fill(0x20, 148, 156)
    block.write(kindFlag, 156, 1, "ascii")
    block.write("ustar\0", 257, 6, "ascii")
    block.write("00", 263, 2, "ascii")
    if (prefixField !== "") block.write(prefixField, 345, 155, "utf8")
    let checksum = 0
    for (const byte of block) checksum += byte
    block.write(`${checksum.toString(8).padStart(6, "0")}\0 `, 148, 8, "ascii")
    return block
}

const padTarBlocks = (buf: Buffer): Buffer => {
    const remainder = buf.length % TAR_BLOCK_SIZE
    return remainder === 0 ? buf : Buffer.concat([buf, Buffer.alloc(TAR_BLOCK_SIZE - remainder, 0)])
}

const buildPaxPathRecord = (path: string): Buffer => {
    const suffix = ` path=${path}\n`
    const suffixBytes = Buffer.byteLength(suffix, "utf8")
    let total = suffixBytes + 1
    while (String(total).length + suffixBytes !== total) total += 1
    return Buffer.from(`${total}${suffix}`, "utf8")
}

const needsPaxHeader = (path: string): boolean => {
    if (Buffer.byteLength(path) <= 100) return false
    const slash = path.lastIndexOf("/")
    if (slash <= 0) return true
    return Buffer.byteLength(path.slice(slash + 1)) > 100 || Buffer.byteLength(path.slice(0, slash)) > 155
}

/** Packs pre-sorted lab files into a deterministic ustar `.tar.gz` archive with SHA-256 digest. */
export const packDeterministicTarGz = (files: ReadonlyArray<RelayLabFile>): TarGzArchive => {
    const chunks: Array<Buffer> = []
    for (const file of files) {
        if (needsPaxHeader(file.path)) {
            const pax = buildPaxPathRecord(file.path)
            chunks.push(buildTarHeader("PaxHeader", pax.length, "x"), padTarBlocks(pax))
        }
        const data = Buffer.from(file.text, "utf8")
        chunks.push(buildTarHeader(file.path, data.length, "0"), padTarBlocks(data))
    }
    chunks.push(Buffer.alloc(TAR_BLOCK_SIZE * 2, 0))
    const content = gzipSync(Buffer.concat(chunks), { level: 9 })
    return { content, sha256: createHash("sha256").update(content).digest("hex") }
}

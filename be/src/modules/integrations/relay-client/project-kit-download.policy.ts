import { isRecord, jsonOf } from "./json.mapper"
import type { KitFile, KitMilestone } from "./project-kit.policy"
import { hashHolds } from "./source-archive.policy"

/** The largest kit answer read; the kit is a handful of short text files. */
export const KIT_MAX_BYTES = 2_000_000

/** A path the kit may write: under `starci/` or `ci/`, plain names only, so nothing lands outside the project folder. */
const KIT_PATH = /^(?:starci|ci)(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+$/u

/** The kit as StarCi handed it out, every file checked. */
export interface DownloadedKit {
    /** The files. */
    readonly files: ReadonlyArray<KitFile>
    /** The milestones in catalog order. */
    readonly milestones: ReadonlyArray<KitMilestone>
    /** The milestone a new project starts with, or null. */
    readonly defaultMilestone: string | null
}

/** What reading a kit answer gave: the kit, or why nothing of it may be written. */
export type KitRead =
    | { readonly kind: "kit"; readonly kit: DownloadedKit }
    /** The answer is cut short or is not a kit. */
    | { readonly kind: "unreadable" }
    /** A file does not match the sha256 that came with it. */
    | { readonly kind: "mismatch"; readonly path: string }

const isTextList = (value: unknown): value is ReadonlyArray<string> =>
    Array.isArray(value) && value.every((item) => typeof item === "string")

const milestoneOf = (value: unknown): KitMilestone | null =>
    isRecord(value) && typeof value.id === "string" && isTextList(value.concepts)
        ? { id: value.id, concepts: value.concepts }
        : null

/** Reads the answer of the kit door. One malformed file, one unsafe path or one wrong sha256 rejects the whole kit. */
export const downloadedKitOf = (bytes: Buffer): KitRead => {
    if (bytes.length === 0 || bytes.length > KIT_MAX_BYTES) return { kind: "unreadable" }
    const read = jsonOf(bytes.toString("utf8"))
    if (read.kind === "unreadable" || !isRecord(read.value)) return { kind: "unreadable" }
    const { files: rawFiles, milestones: rawMilestones, defaultMilestone } = read.value
    if (!Array.isArray(rawFiles) || !Array.isArray(rawMilestones)) return { kind: "unreadable" }
    const files: Array<KitFile> = []
    for (const raw of rawFiles) {
        if (!isRecord(raw)) return { kind: "unreadable" }
        const { path, text, sha256 } = raw
        if (typeof path !== "string" || !KIT_PATH.test(path) || typeof text !== "string" || typeof sha256 !== "string")
            return { kind: "unreadable" }
        if (!hashHolds(Buffer.from(text, "utf8"), sha256)) return { kind: "mismatch", path }
        files.push({ path, text })
    }
    const milestones = rawMilestones.map((raw) => milestoneOf(raw)).filter((milestone) => milestone !== null)
    if (milestones.length !== rawMilestones.length) return { kind: "unreadable" }
    return {
        kind: "kit",
        kit: { files, milestones, defaultMilestone: typeof defaultMilestone === "string" ? defaultMilestone : null },
    }
}

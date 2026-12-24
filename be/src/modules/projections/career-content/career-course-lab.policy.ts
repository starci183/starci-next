import { isRecord } from "@modules/platform/primitives"
import type { CareerLabContract, CareerLabFile, CareerLabHiddenFile } from "./career-course-lab.contracts"

const LISTS = ["services", "files", "chaos", "tests"] as const
const TEXTS = ["lab", "branch", "dir", "compose", "project"] as const

/** True when a stored lab contract has the parts the relay builds a manifest from. */
export const isRelayLabContract = (value: unknown): value is CareerLabContract =>
    isRecord(value) &&
    TEXTS.every((key) => typeof value[key] === "string") &&
    LISTS.every((key) => Array.isArray(value[key])) &&
    isRecord(value["test"]) &&
    (value["grading"] === null ||
        (isRecord(value["grading"]) &&
            typeof value["grading"]["into"] === "string" &&
            Array.isArray(value["grading"]["scenarios"])))

const isLabFile = (value: unknown): value is CareerLabFile =>
    isRecord(value) && typeof value["path"] === "string" && typeof value["text"] === "string"

const isHiddenFile = (value: unknown): value is CareerLabHiddenFile =>
    isLabFile(value) && isRecord(value) && typeof value["sha256"] === "string"

/** The files of a stored cut; a document of another shape holds none. */
export const labFilesIn = (document: unknown): ReadonlyArray<CareerLabFile> =>
    Array.isArray(document) && document.every(isLabFile) ? document.map(({ path, text }) => ({ path, text })) : []

/** The hidden grading files of a stored document; a document of another shape holds none, so nothing is graded with half of them. */
export const hiddenFilesIn = (document: unknown): ReadonlyArray<CareerLabHiddenFile> =>
    Array.isArray(document) && document.every(isHiddenFile)
        ? document.map(({ path, sha256, text }) => ({ path, sha256, text }))
        : []

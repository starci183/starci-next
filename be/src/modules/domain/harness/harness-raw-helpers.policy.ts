import { createHash } from "node:crypto"
import { parseDocument } from "yaml"
import { isRecord } from "@modules/platform/primitives"
import { HARNESS_SCHEMA } from "@modules/platform/relay-protocol"
import {
    HARNESS_ID,
    documentOf,
    firstTitleOf,
    runBlocksOf,
    sectionsOf,
    slugOf,
    titledSectionsOf,
    type MarkdownSection,
} from "./harness-markdown.policy"
import {
    HARNESS_LOCALES,
    type HarnessE2eTitle,
    type HarnessIssue,
    type HarnessKeyNeed,
    type HarnessLocale,
    type HarnessSectionRecord,
    type HarnessStageRecord,
    type HarnessStepRecord,
    type HarnessTool,
    type Localized,
} from "./harness.contracts"

/** The folder of the raw tree this converter reads. */
export const HARNESS_RAW_ROOT = "raw/harness/"

/** The folders a pack never ships. */
const SKIPPED: ReadonlySet<string> = new Set(["node_modules", ".git"])

/** A file of the raw tree with the path relative to `raw/harness/`. */
export interface RawEntry {
    /** Relative path under `raw/harness/`. */
    readonly path: string
    /** UTF-8 file text. */
    readonly text: string
}

/** Parsed localized sections of a guide or doc folder. */
export interface ParsedPageSections {
    /** Localized page title. */
    readonly title: Localized
    /** Localized page summary. */
    readonly summary: Localized
    /** Optional explicit sort order. */
    readonly order: number | null
    /** Optional reading time in minutes. */
    readonly minutes: number | null
    /** Linked probe ids. */
    readonly probes: ReadonlyArray<string>
    /** Ordered sections. */
    readonly sections: ReadonlyArray<HarnessSectionRecord>
}

/** One stage chapter and its steps from a build guide. */
export interface BuildChapter {
    /** Stage id. */
    readonly id: string
    /** Stage heading title. */
    readonly title: string
    /** Ordered step sections. */
    readonly steps: ReadonlyArray<MarkdownSection>
}

/** Tool folder entries grouped by normalized tool name. */
export interface ToolEntryGroup {
    /** Normalized tool id. */
    readonly tool: HarnessTool
    /** Raw folder name. */
    readonly folder: string
    /** Entries inside the folder. */
    readonly group: Array<RawEntry>
}

/** Collects findings while a converter runs. */
export class HarnessFindingsPolicy {
    /** Findings collected so far, in the order they were added. */
    readonly list: Array<HarnessIssue> = []

    /** Records a finding for a file under the raw root, with its error code and message. */
    add(path: string, code: string, message: string): void {
        this.list.push({ path: `${HARNESS_RAW_ROOT}${path}`, code, message })
    }
}

/** Non-empty trimmed string or null. */
export const textOf = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null)

/** A `{ vi, en }` pair, or one plain string read as both; null for anything else. */
export const localizedOf = (value: unknown): Localized | null => {
    const plain = textOf(value)
    if (plain !== null) return { vi: plain, en: plain }
    if (!isRecord(value)) return null
    const vi = textOf(value["vi"])
    const en = textOf(value["en"])
    return vi === null || en === null ? null : { vi, en }
}

/** Array of strings or null. */
export const stringsOf = (value: unknown): ReadonlyArray<string> | null => {
    if (!Array.isArray(value)) return null
    const result: Array<string> = []
    for (const item of value) {
        if (typeof item !== "string") return null
        result.push(item)
    }
    return result
}

/** Reject an unknown schema before converting a raw document or storing its YAML in a learner pack. */
export const harnessDocumentOf = (text: string, kind: keyof typeof HARNESS_SCHEMA): Record<string, unknown> | null => {
    const doc = parseDocument(text)
    if (doc.errors.length > 0) return null
    const raw: unknown = doc.toJS()
    return isRecord(raw) && raw["schema"] === HARNESS_SCHEMA[kind] ? raw : null
}

/** The hash over the path and text of files, sorted by path, so the same files always hash the same. */
export const filesHashOf = (files: ReadonlyArray<RawEntry>): string => {
    const hash = createHash("sha256")
    for (const file of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
        hash.update(file.path).update("\0").update(file.text).update("\0")
    }
    return hash.digest("hex")
}

/** The paths of the server-only files of a build, sorted: they are listed, never read out. */
export const hiddenPathsOf = (live: ReadonlyArray<RawEntry>): Array<string> =>
    live
        .filter((entry) => entry.path.startsWith("hidden/"))
        .map((entry) => entry.path)
        .sort((a, b) => a.localeCompare(b))

/** Whether a path passes through a skipped directory. */
export const isSkippedPath = (path: string): boolean => path.split("/").some((part) => SKIPPED.has(part))

/** Groups entries by the first folder under `prefix`: `<prefix>/<name>/<rest>` becomes name -> rest. */
export const groupedBy = (entries: ReadonlyArray<RawEntry>, prefix: string): Map<string, Array<RawEntry>> => {
    const groups = new Map<string, Array<RawEntry>>()
    for (const entry of entries) {
        if (!entry.path.startsWith(`${prefix}/`)) continue
        const rest = entry.path.slice(prefix.length + 1)
        const slash = rest.indexOf("/")
        if (slash < 1) continue
        const name = rest.slice(0, slash)
        const list = groups.get(name) ?? []
        list.push({ path: rest.slice(slash + 1), text: entry.text })
        groups.set(name, list)
    }
    return groups
}

/** Looks up one exact relative path from an entry list. */
export const textFileOf = (entries: ReadonlyArray<RawEntry>, name: string): string | null =>
    entries.find((entry) => entry.path === name)?.text ?? null

const sectionOf = (
    id: string,
    order: number,
    title: Localized,
    body: Localized,
    run: ReadonlyArray<string>,
): HarnessSectionRecord => ({ id, order, title, body, run })

const unanchoredOf = (
    sections: Record<HarnessLocale, ReadonlyArray<MarkdownSection>>,
): Record<HarnessLocale, ReadonlyArray<MarkdownSection>> => {
    const taken = new Map<string, number>()
    const ids = sections.en.map((section) => {
        const base = slugOf(section.title)
        const seen = taken.get(base) ?? 0
        taken.set(base, seen + 1)
        return seen === 0 ? base : `${base}-${String(seen + 1)}`
    })
    const withIds = (list: ReadonlyArray<MarkdownSection>): ReadonlyArray<MarkdownSection> =>
        list.map((section, index) => ({ ...section, id: ids[index] ?? section.id }))
    return {
        vi: sections.vi.length === sections.en.length ? withIds(sections.vi) : sections.vi,
        en: withIds(sections.en),
    }
}

/** Reads both locale files of a guide or a doc into sections; null when a file is missing or the two disagree. */
export const bothSectionsOf = (
    folder: string,
    entries: ReadonlyArray<RawEntry>,
    findings: HarnessFindingsPolicy,
): ParsedPageSections | null => {
    const docs = HARNESS_LOCALES.map((locale) => {
        const text = textFileOf(entries, `${locale}.md`)
        if (text === null) findings.add(`${folder}/${locale}.md`, "HARNESS_FILE_MISSING", `${locale}.md is missing`)
        return text === null ? null : documentOf(text)
    })
    const [vi, en] = docs
    if (vi === null || vi === undefined || en === null || en === undefined) return null
    const anchored: Record<HarnessLocale, ReadonlyArray<MarkdownSection>> = {
        vi: sectionsOf(vi.body, 2),
        en: sectionsOf(en.body, 2),
    }
    const parsed =
        anchored.vi.length > 0 || anchored.en.length > 0
            ? anchored
            : unanchoredOf({ vi: titledSectionsOf(vi.body, 2), en: titledSectionsOf(en.body, 2) })
    const ids = parsed.vi.map((section) => section.id)
    if (ids.join("|") !== parsed.en.map((section) => section.id).join("|") || new Set(ids).size !== ids.length) {
        findings.add(
            folder,
            "HARNESS_LOCALE_MISMATCH",
            "vi.md and en.md must declare the same unique section ids in the same order",
        )
        return null
    }
    const titleOf = (doc: typeof vi): string =>
        textOf(doc.meta["title"]) ?? firstTitleOf(doc.body) ?? folder.split("/").pop() ?? folder
    const summaryOf = (doc: typeof vi): string => textOf(doc.meta["summary"]) ?? ""
    const order = vi.meta["order"]
    return {
        title: { vi: titleOf(vi), en: titleOf(en) },
        summary: { vi: summaryOf(vi), en: summaryOf(en) },
        order: typeof order === "number" && Number.isFinite(order) ? order : null,
        minutes: typeof vi.meta["minutes"] === "number" ? vi.meta["minutes"] : null,
        probes: stringsOf(vi.meta["probes"]) ?? [],
        sections: parsed.vi.map((section, index) =>
            sectionOf(
                section.id,
                index + 1,
                { vi: section.title, en: parsed.en[index]?.title ?? section.title },
                { vi: section.body, en: parsed.en[index]?.body ?? section.body },
                runBlocksOf(section.body),
            ),
        ),
    }
}

/** Parses optional key needs of a build manifest. */
export const keyNeedsOf = (
    value: unknown,
    path: string,
    findings: HarnessFindingsPolicy,
): ReadonlyArray<HarnessKeyNeed> => {
    if (value === undefined) return []
    if (!Array.isArray(value)) {
        findings.add(path, "HARNESS_BUILD_INVALID", "keys must be a list")
        return []
    }
    return value.flatMap((item): Array<HarnessKeyNeed> => {
        const id = isRecord(item) ? textOf(item["id"]) : null
        const anyOf = isRecord(item) ? stringsOf(item["anyOf"]) : null
        if (id === null || !HARNESS_ID.test(id) || anyOf === null || anyOf.length === 0) {
            findings.add(path, "HARNESS_BUILD_INVALID", "a key need needs an id and a non-empty anyOf list of names")
            return []
        }
        return [{ id, anyOf, note: isRecord(item) ? localizedOf(item["note"]) : null }]
    })
}

/** The stage chapters and steps of one locale's build guide, by stage id. */
export const chaptersOf = (text: string): ReadonlyArray<BuildChapter> =>
    sectionsOf(documentOf(text).body, 2).map((chapter) => ({
        id: chapter.id,
        title: chapter.title,
        steps: sectionsOf(chapter.body, 3),
    }))

/** The e2e tests a stage declares: every id in order, and the title of each that has one. */
interface StageE2e {
    readonly ids: ReadonlyArray<string>
    readonly titles: ReadonlyArray<HarnessE2eTitle>
}

/** Reads the e2e list of a stage, each item an id or `{ id, title: { vi, en } }`; null when an item is neither. */
const stageE2eOf = (value: unknown): StageE2e | null => {
    if (!Array.isArray(value)) return null
    const ids: Array<string> = []
    const titles: Array<HarnessE2eTitle> = []
    for (const item of value) {
        if (typeof item === "string") {
            ids.push(item)
            continue
        }
        const id = isRecord(item) ? textOf(item["id"]) : null
        const title = isRecord(item) ? localizedOf(item["title"]) : null
        if (id === null || title === null) return null
        ids.push(id)
        titles.push({ id, title })
    }
    return { ids, titles }
}

/** The name of a test file without its folder and its extensions. */
const testNameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1).split(".")[0] ?? ""

/** Refuses a title on a test kept under `hidden/`: learners read titles, and a hidden test says nothing of itself. */
export const refuseHiddenTitles = (
    base: string,
    stages: ReadonlyArray<HarnessStageRecord>,
    hiddenPaths: ReadonlyArray<string>,
    findings: HarnessFindingsPolicy,
): void => {
    const hidden = new Set(hiddenPaths.map((path) => testNameOf(path)))
    const told = stages.flatMap((stage) => stage.e2eTitles ?? []).filter((each) => hidden.has(each.id))
    if (told.length === 0) return
    const ids = told.map((each) => each.id).join(", ")
    findings.add(`${base}/stages.yaml`, "HARNESS_BUILD_INVALID", `a hidden test must have no title: ${ids}`)
}

/** Parses validated build stages from raw YAML stages and paired chapters. */
export const buildStagesOf = (
    base: string,
    stagesRaw: ReadonlyArray<unknown>,
    vi: ReadonlyArray<BuildChapter>,
    en: ReadonlyArray<BuildChapter>,
    findings: HarnessFindingsPolicy,
): Array<HarnessStageRecord> => {
    const seenE2e = new Set<string>()
    const stages: Array<HarnessStageRecord> = []
    for (const [position, stage] of stagesRaw.entries()) {
        const parsed = parseBuildStage(base, position, stage, vi, en, seenE2e, findings)
        if (parsed !== null) stages.push(parsed)
    }
    return stages
}

const parseBuildStage = (
    base: string,
    position: number,
    stage: unknown,
    vi: ReadonlyArray<BuildChapter>,
    en: ReadonlyArray<BuildChapter>,
    seenE2e: Set<string>,
    findings: HarnessFindingsPolicy,
): HarnessStageRecord | null => {
    const stageId = isRecord(stage) ? textOf(stage["id"]) : null
    const declared = isRecord(stage) ? stageE2eOf(stage["e2e"]) : null
    const stageTitle = isRecord(stage) ? localizedOf(stage["title"]) : null
    const stageSummary = isRecord(stage) ? localizedOf(stage["summary"]) : null
    if (
        stageId === null ||
        !HARNESS_ID.test(stageId) ||
        declared === null ||
        declared.ids.length === 0 ||
        stageTitle === null ||
        stageSummary === null
    ) {
        findings.add(
            `${base}/stages.yaml`,
            "HARNESS_BUILD_INVALID",
            `stage ${String(position + 1)} needs an id, a title, a summary and e2e ids (a title of one needs vi and en)`,
        )
        return null
    }
    const chapterVi = vi.find((chapter) => chapter.id === stageId)
    const chapterEn = en.find((chapter) => chapter.id === stageId)
    if (chapterVi === undefined || chapterEn === undefined) {
        findings.add(`${base}/vi.md`, "HARNESS_STAGE_UNGUIDED", `stage ${stageId} has no chapter in the guide`)
        return null
    }
    const { ids: e2e, titles } = declared
    const badE2e = e2e.filter((each) => !HARNESS_ID.test(each) || seenE2e.has(each))
    if (badE2e.length > 0) {
        findings.add(`${base}/stages.yaml`, "HARNESS_BUILD_INVALID", `e2e ids must be unique slugs: ${badE2e.join(", ")}`)
    }
    e2e.forEach((each) => seenE2e.add(each))
    const steps: Array<HarnessStepRecord> = chapterVi.steps.map((step, stepIndex) => {
        const other = chapterEn.steps[stepIndex]
        return {
            id: step.id,
            order: stepIndex + 1,
            title: { vi: step.title, en: other?.title ?? step.title },
            body: { vi: step.body, en: other?.body ?? step.body },
            run: runBlocksOf(step.body),
        }
    })
    return {
        id: stageId,
        order: position + 1,
        title: stageTitle,
        summary: stageSummary,
        e2e,
        ...(titles.length === 0 ? {} : { e2eTitles: titles }),
        steps,
    }
}

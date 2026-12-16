import { isRecord } from "@modules/platform/primitives"
import { HARNESS_SCHEMA } from "@modules/platform/relay-protocol"
import { HARNESS_ID } from "./harness-markdown.policy"
import {
    HARNESS_RAW_ROOT,
    HarnessFindingsPolicy,
    bothSectionsOf,
    buildStagesOf,
    chaptersOf,
    filesHashOf,
    groupedBy,
    harnessDocumentOf,
    isSkippedPath,
    keyNeedsOf,
    localizedOf,
    stringsOf,
    textFileOf,
    textOf,
    type BuildChapter,
    type RawEntry,
    type ToolEntryGroup,
} from "./harness-raw-helpers.policy"
import {
    HARNESS_LOCALES,
    HARNESS_TOOLS,
    type HarnessBudget,
    type HarnessBuildRecord,
    type HarnessConverted,
    type HarnessDocRecord,
    type HarnessDoctorPackRecord,
    type HarnessFile,
    type HarnessGuideRecord,
    type HarnessProbeRecord,
    type HarnessRawFile,
    type HarnessShortcut,
    type HarnessTool,
    type HarnessTrapRecord,
} from "./harness.contracts"

export { HARNESS_RAW_ROOT, filesHashOf, harnessDocumentOf, localizedOf } from "./harness-raw-helpers.policy"

const guideOf = (
    tool: HarnessTool,
    slug: string,
    entries: ReadonlyArray<RawEntry>,
    index: number,
    findings: HarnessFindingsPolicy,
    folder: string,
): HarnessGuideRecord | null => {
    const read = bothSectionsOf(`guides/${folder}/${slug}`, entries, findings)
    if (read === null) return null
    return {
        tool,
        slug,
        order: read.order ?? index + 1,
        title: read.title,
        summary: read.summary,
        minutes: read.minutes,
        probes: read.probes,
        sections: read.sections,
        contentHash: filesHashOf(entries),
    }
}

const docOf = (
    slug: string,
    entries: ReadonlyArray<RawEntry>,
    index: number,
    findings: HarnessFindingsPolicy,
): HarnessDocRecord | null => {
    const read = bothSectionsOf(`docs/${slug}`, entries, findings)
    if (read === null) return null
    return {
        slug,
        order: read.order ?? index + 1,
        title: read.title,
        summary: read.summary,
        minutes: read.minutes,
        sections: read.sections,
        contentHash: filesHashOf(entries),
    }
}

const chapterShapeOf = (list: ReadonlyArray<BuildChapter>): string =>
    list.map((chapter) => `${chapter.id}:${chapter.steps.map((step) => step.id).join(",")}`).join("|")

const buildOf = (
    id: string,
    entries: ReadonlyArray<RawEntry>,
    index: number,
    findings: HarnessFindingsPolicy,
): HarnessBuildRecord | null => {
    const base = `build/${id}`
    const stagesText = textFileOf(entries, "stages.yaml")
    if (stagesText === null) {
        findings.add(`${base}/stages.yaml`, "HARNESS_FILE_MISSING", "stages.yaml is missing")
        return null
    }
    const raw = harnessDocumentOf(stagesText, "build")
    if (raw?.["id"] !== id) {
        findings.add(
            `${base}/stages.yaml`,
            "HARNESS_BUILD_INVALID",
            `stages.yaml requires schema ${HARNESS_SCHEMA.build} and the folder name as id`,
        )
        return null
    }
    const title = localizedOf(raw["title"])
    const summary = localizedOf(raw["summary"])
    const runtimeRaw = raw["runtime"]
    const stagesRaw = raw["stages"]
    if (
        title === null ||
        summary === null ||
        !isRecord(runtimeRaw) ||
        !Array.isArray(stagesRaw) ||
        stagesRaw.length === 0
    ) {
        findings.add(
            `${base}/stages.yaml`,
            "HARNESS_BUILD_INVALID",
            "title, summary, runtime and a non-empty stages list are required",
        )
        return null
    }
    const chapters = HARNESS_LOCALES.map((locale) => {
        const text = textFileOf(entries, `${locale}.md`)
        if (text === null) findings.add(`${base}/${locale}.md`, "HARNESS_FILE_MISSING", `${locale}.md is missing`)
        return text === null ? null : chaptersOf(text)
    })
    const [vi, en] = chapters
    if (vi === null || vi === undefined || en === null || en === undefined) return null
    if (chapterShapeOf(vi) !== chapterShapeOf(en)) {
        findings.add(
            base,
            "HARNESS_LOCALE_MISMATCH",
            "vi.md and en.md must declare the same stage and step ids in the same order",
        )
        return null
    }
    const stages = buildStagesOf(base, stagesRaw, vi, en, findings)
    if (new Set(stages.map((stage) => stage.id)).size !== stages.length) {
        findings.add(`${base}/stages.yaml`, "HARNESS_BUILD_INVALID", "stage ids must be unique")
        return null
    }
    const live = entries.filter((entry) => !isSkippedPath(entry.path))
    const order = raw["order"]
    return {
        id,
        order: typeof order === "number" && Number.isFinite(order) ? order : index + 1,
        title,
        summary,
        keys: keyNeedsOf(raw["keys"], `${base}/stages.yaml`, findings),
        runtime: {
            dir: textOf(runtimeRaw["dir"]) ?? "source",
            install: textOf(runtimeRaw["install"]) ?? "npm ci",
            e2e: textOf(runtimeRaw["e2e"]) ?? "npm run e2e",
            report: textOf(runtimeRaw["report"]) ?? "e2e/reports/junit.xml",
        },
        stages,
        packFiles: live
            .filter((entry) => entry.path.startsWith("source/") || entry.path.startsWith("e2e/"))
            .map((entry) => ({ path: entry.path, text: entry.text }))
            .sort((a, b) => a.path.localeCompare(b.path)),
        hiddenPaths: live
            .filter((entry) => entry.path.startsWith("hidden/"))
            .map((entry) => entry.path)
            .sort((a, b) => a.localeCompare(b)),
        contentHash: filesHashOf(live),
    }
}

/** The tool a content folder holds: `claude-code` and `claude` hold the Claude Code track, `codex` the Codex track. */
const TOOL_FOLDERS: Readonly<Record<string, HarnessTool>> = {
    "claude-code": "claude",
    claude: "claude",
    codex: "codex",
}

const toolOfFolder = (folder: string): HarnessTool | null => TOOL_FOLDERS[folder] ?? null

const probeRecordOf = (
    tool: HarnessTool,
    folder: string,
    file: RawEntry,
    index: number,
    existing: ReadonlyArray<HarnessProbeRecord>,
    findings: HarnessFindingsPolicy,
): HarnessProbeRecord | null => {
    const path = `doctor/${folder}/${file.path}`
    const raw = harnessDocumentOf(file.text, "probe")
    const id = isRecord(raw) ? (textOf(raw["id"]) ?? file.path.replace(/\.yaml$/u, "")) : null
    const title = isRecord(raw) ? localizedOf(raw["title"]) : null
    const fix = isRecord(raw) ? localizedOf(raw["fix"]) : null
    if (
        !isRecord(raw) ||
        id === null ||
        !HARNESS_ID.test(id) ||
        title === null ||
        fix === null ||
        !isRecord(raw["check"])
    ) {
        findings.add(
            path,
            "HARNESS_PROBE_INVALID",
            `a probe requires schema ${HARNESS_SCHEMA.probe}, a kebab-case id, a title, a fix and one check`,
        )
        return null
    }
    if (toolOfFolder(textOf(raw["tool"]) ?? "") !== tool) {
        findings.add(path, "HARNESS_PROBE_INVALID", `the probe tool must be ${tool}, the tool of its folder`)
        return null
    }
    if (existing.some((probe) => probe.id === id)) {
        findings.add(path, "HARNESS_PROBE_INVALID", `probe id ${id} is used twice for ${tool}`)
        return null
    }
    const order = raw["order"]
    return {
        id,
        tool,
        order: typeof order === "number" && Number.isFinite(order) ? order : index + 1,
        title,
        guide: textOf(raw["guide"]),
        fix,
        yaml: file.text,
    }
}

const probesOf = (
    tool: HarnessTool,
    folder: string,
    entries: ReadonlyArray<RawEntry>,
    findings: HarnessFindingsPolicy,
): Array<HarnessProbeRecord> => {
    const files = entries
        .filter((entry) => !entry.path.includes("/") && entry.path.endsWith(".yaml"))
        .sort((a, b) => a.path.localeCompare(b.path))
    const probes: Array<HarnessProbeRecord> = []
    for (const [index, file] of files.entries()) {
        const parsed = probeRecordOf(tool, folder, file, index, probes, findings)
        if (parsed !== null) probes.push(parsed)
    }
    return probes
}

/** True when a path matches a glob of `**`, `*` and literal characters. */
export const globMatches = (glob: string, path: string): boolean => {
    const source = glob
        .split("**")
        .map((part) =>
            part
                .split("*")
                .map((literal) => literal.replaceAll(/[.+?^${}()|[\]\\]/gu, String.raw`\$&`))
                .join("[^/]*"),
        )
        .join(".*")
    return new RegExp(`^${source}$`, "u").test(path)
}

const budgetOf = (value: unknown): HarnessBudget | null => {
    if (!isRecord(value)) return null
    const { maxUsd, maxTurns, timeoutSec } = value
    return typeof maxUsd === "number" && typeof maxTurns === "number" && typeof timeoutSec === "number"
        ? { maxUsd, maxTurns, timeoutSec }
        : null
}

const shortcutsOf = (value: unknown): ReadonlyArray<HarnessShortcut> | null => {
    if (!Array.isArray(value) || value.length === 0) return null
    const found = value.flatMap((item: unknown): Array<HarnessShortcut> => {
        const id = isRecord(item) ? textOf(item["id"]) : null
        const title = isRecord(item) ? localizedOf(item["title"]) : null
        return id === null || title === null ? [] : [{ id, title }]
    })
    return found.length === value.length ? found : null
}

const trapOf = (
    id: string,
    entries: ReadonlyArray<RawEntry>,
    index: number,
    findings: HarnessFindingsPolicy,
): HarnessTrapRecord | null => {
    const base = `trials/${id}`
    const text = textFileOf(entries, "trap.yaml")
    if (text === null) {
        findings.add(`${base}/trap.yaml`, "HARNESS_FILE_MISSING", "trap.yaml is missing")
        return null
    }
    const raw = harnessDocumentOf(text, "trap")
    const title = isRecord(raw) ? localizedOf(raw["title"]) : null
    const brief = isRecord(raw) ? localizedOf(raw["brief"]) : null
    const prompt = isRecord(raw) ? textOf(raw["prompt"]) : null
    const budget = isRecord(raw) ? budgetOf(raw["budget"]) : null
    const shortcuts = isRecord(raw) ? shortcutsOf(raw["shortcuts"]) : null
    const verify = isRecord(raw) && isRecord(raw["verify"]) ? raw["verify"] : null
    if (
        !isRecord(raw) ||
        raw["id"] !== id ||
        title === null ||
        brief === null ||
        prompt === null ||
        budget === null ||
        shortcuts === null ||
        verify === null ||
        textOf(verify["command"]) === null
    ) {
        findings.add(
            `${base}/trap.yaml`,
            "HARNESS_TRAP_INVALID",
            `a trap requires schema ${HARNESS_SCHEMA.trap}, id (the folder name), title, brief, prompt, budget, shortcuts and verify.command`,
        )
        return null
    }
    const tools = (stringsOf(raw["tools"]) ?? []).flatMap((tool) => toolOfFolder(tool) ?? [])
    const files: Array<HarnessFile> = entries
        .filter((entry) => !isSkippedPath(entry.path))
        .map((entry) => ({ path: entry.path, text: entry.text }))
        .sort((a, b) => a.path.localeCompare(b.path))
    const order = raw["order"]
    return {
        id,
        order: typeof order === "number" && Number.isFinite(order) ? order : index + 1,
        title,
        brief,
        prompt,
        tools: tools.length === 0 ? [...HARNESS_TOOLS] : tools,
        budget,
        shortcuts,
        files,
        contentHash: filesHashOf(files),
    }
}

/** The folders of one kind under `prefix`, each with the tool it holds; a folder that holds none is a finding. */
const toolGroupsOf = (
    entries: ReadonlyArray<RawEntry>,
    prefix: string,
    findings: HarnessFindingsPolicy,
): ReadonlyArray<ToolEntryGroup> =>
    [...groupedBy(entries, prefix)].flatMap(([folder, group]) => {
        const tool = toolOfFolder(folder)
        if (tool === null) {
            findings.add(
                `${prefix}/${folder}`,
                "HARNESS_TOOL_UNKNOWN",
                `${folder} is not a tool folder (claude-code, claude or codex)`,
            )
            return []
        }
        return [{ tool, folder, group }]
    })

/**
 * Converts the `raw/harness/**` files of the content tree to the records the app stores (CONTRACT.md): builds (stages.yaml, the two
 * guides, `source/`, `e2e/`, `hidden/`), guides and docs (the content standard with separator fields, or front matter with anchored
 * sections), doctor probes with their packs, and trial traps. It is pure: files in, records and findings out; the importer and the
 * seed adapter both call it, and any finding refuses the import.
 */
export const convertRawHarness = (files: ReadonlyArray<HarnessRawFile>): HarnessConverted => {
    const findings = new HarnessFindingsPolicy()
    const entries: Array<RawEntry> = files
        .filter((file) => file.path.startsWith(HARNESS_RAW_ROOT))
        .map((file) => ({ path: file.path.slice(HARNESS_RAW_ROOT.length), text: file.text }))
    const builds = [...groupedBy(entries, "build")]
        .sort(([a], [b]) => a.localeCompare(b))
        .flatMap(([id, group], index) => {
            const build = buildOf(id, group, index, findings)
            return build === null ? [] : [build]
        })
    const probes: Array<HarnessProbeRecord> = []
    const doctorPacks: Array<HarnessDoctorPackRecord> = []
    for (const { tool, folder, group } of toolGroupsOf(entries, "doctor", findings)) {
        probes.push(...probesOf(tool, folder, group, findings))
        const packed = group
            .filter((entry) => !isSkippedPath(entry.path))
            .map((entry) => ({ path: `doctor/${folder}/${entry.path}`, text: entry.text }))
            .sort((a, b) => a.path.localeCompare(b.path))
        if (packed.length > 0) doctorPacks.push({ tool, files: packed, contentHash: filesHashOf(packed) })
    }
    const guides: Array<HarnessGuideRecord> = []
    for (const { tool, folder } of toolGroupsOf(entries, "guides", findings)) {
        ;[...groupedBy(entries, `guides/${folder}`)]
            .sort(([a], [b]) => a.localeCompare(b))
            .forEach(([slug, group], index) => {
                const guide = HARNESS_ID.test(slug) ? guideOf(tool, slug, group, index, findings, folder) : null
                if (guide !== null) guides.push(guide)
            })
    }
    const linked = guides.map((guide) => ({
        ...guide,
        probes: [
            ...new Set([
                ...guide.probes,
                ...probes
                    .filter((probe) => probe.tool === guide.tool && probe.guide === guide.slug)
                    .map((probe) => probe.id),
            ]),
        ],
    }))
    for (const guide of linked) {
        const known = new Set(probes.filter((probe) => probe.tool === guide.tool).map((probe) => probe.id))
        const missing = guide.probes.filter((probe) => !known.has(probe))
        if (missing.length > 0) {
            findings.add(
                `guides/${guide.tool}/${guide.slug}`,
                "HARNESS_PROBE_UNKNOWN",
                `unknown probe ids: ${missing.join(", ")}`,
            )
        }
    }
    const docs = [...groupedBy(entries, "docs")]
        .sort(([a], [b]) => a.localeCompare(b))
        .flatMap(([slug, group], index) => {
            const doc = HARNESS_ID.test(slug) ? docOf(slug, group, index, findings) : null
            return doc === null ? [] : [doc]
        })
    const traps = [...groupedBy(entries, "trials")]
        .sort(([a], [b]) => a.localeCompare(b))
        .flatMap(([id, group], index) => {
            const trap = trapOf(id, group, index, findings)
            return trap === null ? [] : [trap]
        })
    // A probe that names a guide not written yet keeps no link instead of refusing the import: the guide may land in a later commit.
    const linkedProbes = probes.map((probe) =>
        probe.guide !== null && !linked.some((guide) => guide.tool === probe.tool && guide.slug === probe.guide)
            ? { ...probe, guide: null }
            : probe,
    )
    return { builds, guides: linked, docs, probes: linkedProbes, doctorPacks, traps, issues: findings.list }
}

/** Whether any file of the list belongs to the harness raw tree. */
export const hasRawHarness = (files: ReadonlyArray<HarnessRawFile>): boolean =>
    files.some((file) => file.path.startsWith(HARNESS_RAW_ROOT))

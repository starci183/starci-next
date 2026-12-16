import { parseDocument } from "yaml"
import { isRecord } from "@modules/platform/primitives"

/** The id of a heading anchor and of a stage, step, section or probe. */
export const HARNESS_ID: RegExp = /^[a-z0-9][a-z0-9-]{0,63}$/u

interface FenceMarker {
    readonly marker: string
    readonly tag: string
}

interface AnchoredHeading {
    readonly level: number
    readonly title: string
    readonly id: string
}

interface PlainHeading {
    readonly level: number
    readonly title: string
}

interface AnchoredSectionDraft {
    readonly id: string
    readonly title: string
    readonly lines: Array<string>
}

interface TitledSectionDraft {
    readonly title: string
    readonly lines: Array<string>
}

const parseFence = (line: string): FenceMarker | null => {
    const trimmed = line.trimEnd()
    let index = 0
    const ch = trimmed[0]
    if (ch !== "`" && ch !== "~") return null
    while (index < trimmed.length && trimmed[index] === ch) index += 1
    if (index < 3) return null
    const rest = trimmed.slice(index).trim()
    if (rest !== "" && !/^[A-Za-z0-9_-]+$/u.test(rest)) return null
    return { marker: trimmed.slice(0, index), tag: rest }
}

const nextFence = (current: string | null, line: string, marker: FenceMarker | null): string | null => {
    if (marker === null) return current
    if (current === null) return marker.marker
    return line.startsWith(current) ? null : current
}

const parsePlainHeading = (line: string): PlainHeading | null => {
    let level = 0
    while (level < 6 && line[level] === "#") level += 1
    if (level === 0) return null
    const rest = line.slice(level)
    if (rest.length === 0 || (rest[0] !== " " && rest[0] !== "\t")) return null
    const title = rest.trim()
    return title === "" ? null : { level, title }
}

const stripTrailingAnchor = (text: string): string => {
    const trimmed = text.trimEnd()
    if (!trimmed.endsWith("}")) return trimmed
    const open = trimmed.lastIndexOf("{#")
    if (open === -1) return trimmed
    return trimmed.slice(0, open).trimEnd()
}

const parseAnchoredHeading = (line: string): AnchoredHeading | null => {
    const plain = parsePlainHeading(line)
    if (!plain?.title.endsWith("}")) return null
    const open = plain.title.lastIndexOf("{#")
    if (open === -1) return null
    const id = plain.title.slice(open + 2, -1)
    if (!HARNESS_ID.test(id)) return null
    const title = plain.title.slice(0, open).trimEnd()
    return title === "" ? null : { level: plain.level, title, id }
}

const trimDashes = (text: string): string => {
    let start = 0
    let end = text.length
    while (start < end && text[start] === "-") start += 1
    while (end > start && text[end - 1] === "-") end -= 1
    return text.slice(start, end)
}

/** A markdown file split into its front matter and its text. */
export interface MarkdownDocument {
    /** The front matter keys, empty when there is none. */
    readonly meta: Readonly<Record<string, unknown>>
    /** The text after the front matter. */
    readonly body: string
}

/** One anchored section: the heading's title and id and the text under it up to the next heading of the same or a higher level. */
export interface MarkdownSection {
    /** The anchor id. */
    readonly id: string
    /** The heading text without the anchor. */
    readonly title: string
    /** The text under the heading, trimmed. */
    readonly body: string
}

/** The line the lesson standard puts between a field name and its value. */
export const SEPARATOR = "<!-- @starci/seperator -->"

/** The fields of a separator file (`# name`, value, `# name`, value...): the content standard of guides and docs. */
const separatorFieldsOf = (text: string): Readonly<Record<string, string>> => {
    const parts = text.split(SEPARATOR).map((part) => part.trim())
    const fields: Record<string, string> = {}
    for (let index = 0; index + 1 < parts.length; index += 1) {
        const name = /^# ([A-Za-z]+)$/u.exec(parts[index] ?? "")?.[1]
        if (name !== undefined) {
            fields[name] = parts[index + 1] ?? ""
            index += 1
        }
    }
    return fields
}

const numberOf = (value: string | undefined): number | undefined => {
    const parsed = Number(value)
    return value !== undefined && value !== "" && Number.isFinite(parsed) ? parsed : undefined
}

/** The probe ids a `doctorProbes` field lists, one per line or comma separated, without the tool prefix (`claude-code/id`). */
const probeIdsOf = (value: string | undefined): ReadonlyArray<string> =>
    (value ?? "")
        .split(/[\n,]/u)
        .map((item) => item.trim().split("/").pop() ?? "")
        .filter((item) => item !== "")

/** Splits the front matter (`---` fenced yaml at the very start) from the text; an unreadable front matter is empty. */
export const documentOf = (text: string): MarkdownDocument => {
    const normal = text.replaceAll("\r\n", "\n")
    if (normal.includes(SEPARATOR)) {
        const fields = separatorFieldsOf(normal)
        const order = numberOf(fields["sortIndex"])
        const minutes = numberOf(fields["minutesRead"])
        return {
            meta: {
                ...(fields["title"] === undefined ? {} : { title: fields["title"] }),
                ...(fields["description"] === undefined ? {} : { summary: fields["description"] }),
                ...(order === undefined ? {} : { order }),
                ...(minutes === undefined ? {} : { minutes }),
                probes: probeIdsOf(fields["doctorProbes"]),
            },
            body: fields["body"] ?? "",
        }
    }
    const match = /^---\n([\s\S]*?)\n---\n?/u.exec(normal)
    if (match === null) return { meta: {}, body: normal }
    const doc = parseDocument(match[1] ?? "")
    const body = normal.slice(match[0].length)
    if (doc.errors.length > 0) return { meta: {}, body }
    const meta: unknown = doc.toJS()
    return { meta: isRecord(meta) ? meta : {}, body }
}

/** The heading `# Title` of the first level-one heading outside code, or null. */
export const firstTitleOf = (body: string): string | null => {
    let fence: string | null = null
    for (const line of body.split("\n")) {
        const marker = parseFence(line)
        fence = nextFence(fence, line, marker)
        if (fence === null && marker === null) {
            const heading = parsePlainHeading(line)
            if (heading?.level === 1) return stripTrailingAnchor(heading.title).trim()
        }
    }
    return null
}

/**
 * The anchored headings of one level, in order, with the text under each: a heading line outside code fences that ends with
 * `{#id}`. Text before the first heading and unanchored headings of the level belong to no section (an unanchored heading ends the
 * section above it).
 */
export const sectionsOf = (body: string, level: number): ReadonlyArray<MarkdownSection> => {
    const found: Array<AnchoredSectionDraft> = []
    let fence: string | null = null
    for (const line of body.split("\n")) {
        const marker = parseFence(line)
        fence = nextFence(fence, line, marker)
        if (fence === null && marker === null) {
            const anchored = parseAnchoredHeading(line)
            if (anchored?.level === level) {
                found.push({ id: anchored.id, title: anchored.title, lines: [] })
                continue
            }
            const plain = parsePlainHeading(line)
            if (plain !== null && plain.level <= level) {
                found.push({ id: "", title: "", lines: [] })
                continue
            }
        }
        found.at(-1)?.lines.push(line)
    }
    return found
        .filter((section) => section.id !== "")
        .map((section) => ({ id: section.id, title: section.title, body: section.lines.join("\n").trim() }))
}

/** The fenced blocks tagged `run`, each as its trimmed text. */
export const runBlocksOf = (body: string): ReadonlyArray<string> => {
    const blocks: Array<string> = []
    let current: Array<string> | null = null
    let fence = ""
    for (const line of body.split("\n")) {
        const marker = parseFence(line)
        if (current === null) {
            if (marker?.tag === "run") {
                current = []
                fence = marker.marker
            }
            continue
        }
        if (line.startsWith(fence) && line.trim() === fence) {
            const text = current.join("\n").trim()
            if (text !== "") blocks.push(text)
            current = null
            continue
        }
        current.push(line)
    }
    return blocks
}

/**
 * The headings of one level with no anchor, in order, with the text under each: the shape of a guide or doc written in the content
 * standard (`## Title`), where the converter gives each section an id from its English title.
 */
export const titledSectionsOf = (body: string, level: number): ReadonlyArray<MarkdownSection> => {
    const found: Array<TitledSectionDraft> = []
    let fence: string | null = null
    for (const line of body.split("\n")) {
        const marker = parseFence(line)
        fence = nextFence(fence, line, marker)
        const heading = fence === null && marker === null ? parsePlainHeading(line) : null
        if (heading !== null && heading.level <= level) {
            found.push({ title: heading.level === level ? heading.title : "", lines: [] })
            continue
        }
        found.at(-1)?.lines.push(line)
    }
    return found
        .filter((section) => section.title !== "")
        .map((section) => ({
            id: "",
            title: stripTrailingAnchor(section.title),
            body: section.lines.join("\n").trim(),
        }))
}

/** A slug of a heading: lower case ASCII words joined by dashes, at most 64 characters, `section` when nothing is left. */
export const slugOf = (title: string): string => {
    const normalized = title
        .normalize("NFD")
        .replaceAll(/[\u0300-\u036f]/gu, "")
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/gu, "-")
    const slug = trimDashes(trimDashes(normalized).slice(0, 64))
    return slug === "" ? "section" : slug
}

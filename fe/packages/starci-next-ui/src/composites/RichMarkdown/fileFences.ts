/** A run of markdown, or one fence that names the file it was copied from (` ```ts file=src/products.ts lines=123-131 `). */
export type FencePiece =
    | { readonly kind: "markdown"; readonly source: string }
    | {
          readonly kind: "file"
          readonly language: string | null
          readonly path: string
          readonly file: string
          readonly start: number
          readonly highlight: ReadonlyArray<number>
          readonly code: string
      }

type OpeningFence = { readonly mark: string; readonly info: string }

/** Parses a markdown fence opening line (` ``` ` or `~~~`, up to 3 leading spaces). */
const parseOpening = (line: string): OpeningFence | null => {
    let i = 0
    while (i < 3 && line[i] === " ") i += 1
    const ch = line[i]
    if (ch !== "`" && ch !== "~") return null
    let end = i
    while (end < line.length && line[end] === ch) end += 1
    if (end - i < 3) return null
    return { mark: line.slice(i, end), info: line.slice(end).trim() }
}

const isClosing = (line: string, mark: string): boolean => {
    const trimmed = line.trim()
    return trimmed.length >= mark.length && trimmed === mark.charAt(0).repeat(trimmed.length)
}

const readWord = (text: string, from: number, stop: string): readonly [string, number] => {
    let end = from
    while (end < text.length && !stop.includes(text[end] ?? "")) end += 1
    return [text.slice(from, end), end]
}

const readMetaValue = (info: string, from: number): readonly [string, number] => {
    if (info[from] === '"') {
        const [val, next] = readWord(info, from + 1, '"')
        return [val, info[next] === '"' ? next + 1 : next]
    }
    return readWord(info, from, " ")
}

/** Parses `key=value` and `key="quoted value"` pairs from an info string. */
const metaOf = (info: string): Readonly<Record<string, string>> => {
    const result: Record<string, string> = {}
    let i = 0
    while (i < info.length) {
        while (i < info.length && info[i] === " ") i += 1
        const [key, afterKey] = readWord(info, i, "= ")
        if (info[afterKey] !== "=") {
            i = afterKey + 1
            continue
        }
        const [val, afterVal] = readMetaValue(info, afterKey + 1)
        if (key !== "") result[key] = val
        i = afterVal
    }
    return result
}

const highlightOf = (value: string, start: number): ReadonlyArray<number> =>
    value
        .split(",")
        .flatMap((part) => {
            const [from, to] = part.split("-").map((each) => Number.parseInt(each.trim(), 10))
            if (from === undefined || !Number.isFinite(from)) return []
            const last = to !== undefined && Number.isFinite(to) ? to : from
            return Array.from({ length: Math.max(0, last - from) + 1 }, (_, idx) => from + idx)
        })
        .map((line) => (line < start ? start + line - 1 : line))

const buildFilePiece = (info: string, meta: Readonly<Record<string, string>>, file: string, code: string): FencePiece => {
    const language = info.split(/\s+/u)[0] ?? ""
    const range = meta["lines"] ?? ""
    const start = Number.parseInt(range.split("-")[0] ?? "", 10)
    const first = Number.isFinite(start) && start > 0 ? start : 1
    return {
        kind: "file",
        language: language === "" || language.includes("=") ? null : language,
        path: range === "" ? file : `${file}:${range}`,
        file,
        start: first,
        highlight: highlightOf(meta["highlight"] ?? "", first),
        code,
    }
}

/** Cuts a markdown source at fences whose info string names a `file=`. */
export const fileFencesOf = (source: string): ReadonlyArray<FencePiece> => {
    const pieces: Array<FencePiece> = []
    const lines = source.split("\n")
    let plain: Array<string> = []
    const flushPlain = (): void => {
        if (plain.join("\n").trim() !== "") pieces.push({ kind: "markdown", source: plain.join("\n") })
        plain = []
    }
    let index = 0
    while (index < lines.length) {
        const line = lines[index] ?? ""
        const opening = parseOpening(line)
        if (opening === null) {
            plain.push(line)
            index += 1
            continue
        }
        const end = lines.findIndex((each, at) => at > index && isClosing(each, opening.mark))
        const close = end < 0 ? lines.length : end
        const meta = metaOf(opening.info)
        const file = meta["file"] ?? ""
        if (file === "") {
            plain.push(...lines.slice(index, close + 1))
        } else {
            flushPlain()
            pieces.push(buildFilePiece(opening.info, meta, file, lines.slice(index + 1, close).join("\n")))
        }
        index = close + 1
    }
    flushPlain()
    return pieces
}

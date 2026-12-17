"use client"

import { useMemo, useSyncExternalStore, type ReactNode } from "react"
import { createHighlighterCore, createJavaScriptRegexEngine } from "react-shiki/core"
import { hastToReact } from "./hast"

/**
 * The code to draw and the language its fence names (`null` for a fence that names none); for an excerpt of a file, the number of its first
 * line, whether to number the lines and the lines to mark (numbered as in the file).
 */
type HighlightedCodeProps = {
    readonly code: string
    readonly language: string | null
    readonly start?: number
    readonly lineNumbers?: boolean
    readonly highlightLines?: ReadonlyArray<number>
}

/** How the lines are drawn: numbered from `start` in Grammar's gutter, and which of them carry Grammar's marked-line band. */
type LineOptions = { readonly start: number; readonly numbered: boolean; readonly marked: ReadonlyArray<number> }

/** The Shiki themes as CSS variables: both are in the HTML, the document class picks one (see `globals.css`), so a theme switch never re-highlights. */
const THEMES = { light: "material-theme-lighter", dark: "material-theme-darker" } as const

/** The grammar every fence name maps to; a name outside this table is drawn as plain text, framed the same way. */
const GRAMMAR_OF: Readonly<Record<string, string>> = {
    ts: "typescript",
    typescript: "typescript",
    tsx: "typescript",
    js: "javascript",
    javascript: "javascript",
    jsx: "javascript",
    json: "json",
    bash: "shellscript",
    sh: "shellscript",
    shell: "shellscript",
    zsh: "shellscript",
    shellscript: "shellscript",
    terminal: "shellscript",
    sql: "sql",
    yaml: "yaml",
    yml: "yaml",
    diff: "diff",
    go: "go",
    golang: "go",
    java: "java",
    csharp: "csharp",
    cs: "csharp",
    "c#": "csharp",
}

type Highlighter = Awaited<ReturnType<typeof createHighlighterCore>>

/**
 * The one highlighter of the page: the JavaScript regex engine (no WebAssembly to fetch), the two themes and the grammars the lessons use. It
 * starts loading when this module is first imported, long before a lesson's text has arrived, so a block is coloured the moment it draws.
 */
const highlighterPromise: Promise<Highlighter> = createHighlighterCore({
    themes: [import("shiki/themes/material-theme-lighter.mjs"), import("shiki/themes/material-theme-darker.mjs")],
    langs: [
        import("shiki/langs/typescript.mjs"),
        import("shiki/langs/javascript.mjs"),
        import("shiki/langs/json.mjs"),
        import("shiki/langs/shellscript.mjs"),
        import("shiki/langs/sql.mjs"),
        import("shiki/langs/yaml.mjs"),
        import("shiki/langs/diff.mjs"),
        import("shiki/langs/go.mjs"),
        import("shiki/langs/java.mjs"),
        import("shiki/langs/csharp.mjs"),
    ],
    engine: createJavaScriptRegexEngine(),
})

/** The loaded highlighter, `null` until the promise settles (and after it fails: a block then stays plain). */
let loaded: Highlighter | null = null
let startedLoading = false
const listeners = new Set<() => void>()

const ensureHighlighter = (): void => {
    if (startedLoading) return
    startedLoading = true
    void highlighterPromise.then(
        (highlighter) => {
            loaded = highlighter
            listeners.forEach((listener) => listener())
        },
        () => undefined,
    )
}

const subscribe = (listener: () => void): (() => void) => {
    ensureHighlighter()
    listeners.add(listener)
    return () => listeners.delete(listener)
}
const readLoaded = (): Highlighter | null => loaded
/** The server (and the hydrating client) render plain code; the client then switches to the coloured elements in the same commit it can. */
const readServer = (): Highlighter | null => null

/** The React tree of a coloured block, `null` when Shiki cannot draw it (a failure falls back to the plain code). */
const toReact = (highlighter: Highlighter, code: string, language: string | null, lines: LineOptions): ReactNode | null => {
    try {
        const root = highlighter.codeToHast(code, {
            lang: GRAMMAR_OF[(language ?? "").toLowerCase()] ?? "text",
            themes: THEMES,
            defaultColor: false,
            transformers:
                !lines.numbered && lines.marked.length === 0
                    ? []
                    : [
                          {
                              code(node) {
                                  node.properties["data-grammar-code-lines"] = "true"
                                  if (lines.numbered) node.properties["data-grammar-line-numbers"] = "true"
                                  node.children = node.children.filter(
                                      (child) => child.type !== "text" || child.value !== "\n",
                                  )
                              },
                              line(node, line) {
                                  const number = lines.start + line - 1
                                  node.properties["class"] = "line starci-core-code-line"
                                  node.properties["data-line"] = String(number)
                                  if (lines.marked.includes(number))
                                      node.properties["data-grammar-line-highlighted"] = "true"
                              },
                          },
                      ],
        })
        return hastToReact(root, "shiki")
    } catch {
        return null
    }
}

/** Renders a Shiki-highlighted code block, falling back to plain text while the highlighter loads. */
export const HighlightedCode = (props: HighlightedCodeProps) => {
    const highlighter = useSyncExternalStore(subscribe, readLoaded, readServer)
    const rendered = useMemo(
        () =>
            highlighter === null
                ? null
                : toReact(highlighter, props.code, props.language, {
                      start: props.start ?? 1,
                      numbered: props.lineNumbers === true,
                      marked: props.highlightLines ?? [],
                  }),
        [highlighter, props.code, props.language, props.start, props.lineNumbers, props.highlightLines],
    )
    if (rendered === null) {
        return (
            <div data-grammar-fenced-code-highlight="true">
                <pre>
                    <code>{props.code}</code>
                </pre>
            </div>
        )
    }
    return <div data-grammar-fenced-code-highlight="true">{rendered}</div>
}

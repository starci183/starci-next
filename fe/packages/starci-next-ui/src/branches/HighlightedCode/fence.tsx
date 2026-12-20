"use client"

import type { ReactNode } from "react"
import { CodeBlock } from "@starci/grammar/common"
import { useCodeTokens } from "@starci/grammar/core/ext/markdown/react"

/** The words of the Copy command a fence draws when the caller gives no action of its own. */
export type HighlightedFenceCopy = { readonly copy: string; readonly copied: string }

/** What a coloured code block needs: Grammar's `CodeBlock` frame (header, path, note, copy) around the Shiki-highlighted code. */
export type HighlightedFenceProps = {
    readonly code: string
    readonly language?: string
    readonly label?: string
    readonly path?: string
    readonly note?: ReactNode
    readonly showLanguage?: boolean
    /** Optional localized copy labels; when set, enables `CodeBlock` copy command. */
    readonly copy?: HighlightedFenceCopy
    readonly start?: number
    readonly lineNumbers?: boolean
    readonly highlightLines?: ReadonlyArray<number>
}

/**
 * Every code block of the app that shows code (owner: Shiki on every code block, drawn at once): Grammar's `CodeBlock`
 * with Shiki tokens from `useCodeTokens`; an excerpt of a file keeps its numbered and marked lines.
 */
export const HighlightedFence = (props: HighlightedFenceProps) => {
    const tokens = useCodeTokens(props.code, props.language)
    return (
        <CodeBlock
            code={props.code}
            lineNumbers={props.lineNumbers === true}
            copyable={props.copy !== undefined}
            {...(props.language === undefined || props.showLanguage === false ? {} : { language: props.language })}
            {...(props.label === undefined ? {} : { label: props.label })}
            {...(props.path === undefined ? {} : { path: props.path })}
            {...(props.note === undefined ? {} : { note: props.note })}
            {...(props.start === undefined ? {} : { start: props.start })}
            {...(props.highlightLines === undefined ? {} : { highlightLines: props.highlightLines })}
            {...(tokens === undefined ? {} : { tokens })}
            {...(props.copy === undefined ? {} : { labels: { copy: props.copy.copy, copied: props.copy.copied } })}
        />
    )
}

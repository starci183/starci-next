"use client"

import { CodeBlock } from "@starci/grammar/common"
import { useCodeTokens } from "@starci/grammar/core/ext/markdown/react"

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

/** Renders a Shiki-highlighted code block via Grammar's CodeBlock, falling back to plain text while tokens load. */
export const HighlightedCode = (props: HighlightedCodeProps) => {
    const language = props.language ?? undefined
    const tokens = useCodeTokens(props.code, language)
    return (
        <CodeBlock
            code={props.code}
            lineNumbers={props.lineNumbers === true}
            {...(language === undefined ? {} : { language })}
            {...(props.start === undefined ? {} : { start: props.start })}
            {...(props.highlightLines === undefined ? {} : { highlightLines: props.highlightLines })}
            {...(tokens === undefined ? {} : { tokens })}
        />
    )
}

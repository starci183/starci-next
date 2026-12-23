"use client"

import { Image, Text } from "@starci/grammar/common"
import { useState } from "react"

/** The picture, what it shows, and the sentence that stands in for it. */
interface SharePreviewProps {
    readonly src: string
    readonly alt: string
    readonly failedText: string
}

/** The picture a pasted link shows. An address that is missing or does not load is said in words, never left as an empty plate. */
export const SharePreview = (props: SharePreviewProps) => {
    const [brokenSrc, setBrokenSrc] = useState<string>()
    if (props.src === "" || props.src === brokenSrc) return <Text tone="muted">{props.failedText}</Text>
    return (
        <Image
            src={props.src}
            alt={props.alt}
            ratio="auto"
            onLoadStateChange={(state) => (state === "error" ? setBrokenSrc(props.src) : undefined)}
        />
    )
}

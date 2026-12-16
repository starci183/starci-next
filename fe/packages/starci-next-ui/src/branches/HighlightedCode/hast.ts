import { Fragment, createElement, type ReactElement } from "react"

type HastNode = {
    readonly type: string
    readonly value?: string
    readonly tagName?: string
    readonly properties?: Readonly<Record<string, unknown>>
}

const isHastNode = (value: unknown): value is HastNode =>
    typeof value === "object" && value !== null && "type" in value && typeof Reflect.get(value, "type") === "string"

const childNodesOf = (node: HastNode): ReadonlyArray<HastNode> => {
    const raw: unknown = Reflect.get(node, "children")
    return Array.isArray(raw) ? raw.filter(isHastNode) : []
}

const parseInlineCss = (raw: string): Readonly<Record<string, string>> => {
    const out: Record<string, string> = {}
    for (const part of raw.split(";")) {
        const colon = part.indexOf(":")
        if (colon === -1) continue
        const key = part.slice(0, colon).trim()
        const value = part.slice(colon + 1).trim()
        if (key !== "" && value !== "") out[key] = value
    }
    return out
}

const classStringOf = (value: unknown): string => {
    if (Array.isArray(value)) return value.join(" ")
    return typeof value === "string" ? value : ""
}

const hastPropsOf = (raw: Readonly<Record<string, unknown>> | undefined, key: string): Record<string, unknown> => {
    const props: Record<string, unknown> = { key }
    if (raw === undefined) return props
    for (const [name, value] of Object.entries(raw)) {
        if (value === undefined || value === null) continue
        if (name === "className" || name === "class") {
            props.className = classStringOf(value)
        } else if (name === "style" && typeof value === "string") {
            props.style = parseInlineCss(value)
        } else {
            props[name] = value
        }
    }
    return props
}

/** Converts a Shiki HAST root or element tree into React elements without raw HTML injection. */
export const hastToReact = (node: HastNode, key: string): ReactElement => {
    if (node.type === "text") return createElement(Fragment, { key }, node.value ?? "")
    const nodes = childNodesOf(node).map((child, idx) => hastToReact(child, `${key}-${String(idx)}`))
    if (node.type === "element" && node.tagName !== undefined) {
        return createElement(node.tagName, hastPropsOf(node.properties, key), ...nodes)
    }
    return createElement(Fragment, { key }, ...nodes)
}

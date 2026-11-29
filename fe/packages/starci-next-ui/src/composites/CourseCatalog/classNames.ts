import { cn } from "@heroui/react"

/**
 * The frame of the bubble roadmap: the KnowledgeMap fills its region (`ui/components/graph.md` "KnowledgeMap": keep the panel about 70vh
 * tall so the page scrolls past it), never under 26rem so a phone still shows two clusters across with their names.
 */
export const MAP_FRAME_CLASS_NAME: string | undefined = cn("flex h-[70vh] min-h-[26rem] flex-col")

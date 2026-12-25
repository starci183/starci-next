import { cn } from "@heroui/react"

/** Below the shell's wide width: a phone. */
export const COMPACT_ONLY_CLASS_NAME: string | undefined = cn("md:hidden")

/** From the shell's wide width on, where the sidebar stands. */
export const WIDE_ONLY_CLASS_NAME: string | undefined = cn("max-md:hidden")

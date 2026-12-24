/** A date or a count with its unit as one unbroken run: the line wraps before or after it, never inside. */
export const unbroken = (words: string): string => words.replaceAll(" ", "\u00a0")

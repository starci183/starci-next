import { Inter } from "next/font/google"
import type { NextFontWithVariable } from "next/dist/compiled/@next/font"

/**
 * The one typeface of the app, markdown included: Inter, the face of the Grammar Core theme, served by next/font;
 * its class defines `--font-sans` directly (the stylesheets may alias no private token).
 */
export const brandFont: NextFontWithVariable = Inter({
    subsets: ["latin", "vietnamese"],
    variable: "--font-sans",
    display: "swap",
})

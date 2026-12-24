import { Inter } from "next/font/google"

/**
 * The one typeface of the app, markdown included: Inter, the face of the Grammar Core theme, served by next/font;
 * its class defines `--font-sans` directly (the stylesheets may alias no private token).
 */
const brandFont = Inter({
    subsets: ["latin", "vietnamese"],
    variable: "--font-sans",
    display: "swap",
})

/** The class of `<body>`: it defines `--font-sans` and sets the family, so an overlay portalled there inherits it. */
export const brandFontClass: string = `${brandFont.variable} ${brandFont.className}`

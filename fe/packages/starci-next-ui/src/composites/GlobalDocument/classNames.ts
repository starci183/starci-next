/** The class HeroUI and the brand file read on `html` for each theme. */
export const THEME_CLASS_NAMES: Readonly<Record<"light" | "dark", string>> = { light: "light", dark: "dark" }

/** The class of `<body>`: the font loader's class of the app's typeface, when it loads one. */
export const bodyClassName = (typeface: string | undefined): string | undefined => typeface

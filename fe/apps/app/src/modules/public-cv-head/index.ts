/**
 * How the name and the title of a public CV are worded. The page title, the preview image and the share sheet read their
 * words from here, so they cannot differ; the read behind the head is `hooks/publicCv/publicCv.server.ts`.
 */

/** The values the title message is filled with. */
type PublicCvTitleValues = { readonly name: string }

/** The name a CV shows: a name that is missing or reads like an e-mail address is never printed. */
export const publicCvNameOf = (name: string, neutral: string): string =>
    name === "" || name.includes("@") ? neutral : name

/** The title of a public CV page, of its link preview and of the card in the share sheet. */
export const publicCvTitleOf = (
    t: (key: "documentTitle", values: PublicCvTitleValues) => string,
    name: string,
): string => t("documentTitle", { name })

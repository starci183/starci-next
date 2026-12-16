import { cache } from "react"
import { ApiFailure } from "@/modules/failure"
import { failing } from "../../graphql/clients/failure"
import { queryPublicCv } from "../../graphql/queries/query-public-cv"
import type { PublicCvQuery } from "../../graphql/__generated__/graphql"
import { PUBLIC_CV_NOT_FOUND_CODES } from "./public-cv-codes"

/** The window the server read may take before the page reads in the browser instead. */
const TIMEOUT_MS = 3000

/** What the server learned about a link: the CV, that there is none, or that it could not tell. */
export type PublicCvRead =
    | { readonly status: "found"; readonly cv: PublicCvQuery["publicCv"] }
    | { readonly status: "notFound" }
    | { readonly status: "unavailable" }

/**
 * Reads the public CV of a link on the server, for the page metadata, the preview image and the HTTP status of a missing CV.
 * A slow or failing career API is `unavailable`, never a thrown error, so the page still draws and reads in the browser.
 * One request shares one read.
 */
export const readPublicCv: (slug: string, locale: string) => Promise<PublicCvRead> = cache(
    async (slug: string, locale: string): Promise<PublicCvRead> => {
        try {
            const result = await failing(() =>
                queryPublicCv({
                    request: { slug, locale },
                    signal: AbortSignal.timeout(TIMEOUT_MS),
                }),
            )
            if (result.data?.publicCv !== undefined) return { status: "found", cv: result.data.publicCv }
            return { status: "unavailable" }
        } catch (error) {
            if (error instanceof ApiFailure && error.code !== undefined && PUBLIC_CV_NOT_FOUND_CODES.has(error.code))
                return { status: "notFound" }
            return { status: "unavailable" }
        }
    },
)

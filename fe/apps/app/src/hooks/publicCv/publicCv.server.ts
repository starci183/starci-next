import "server-only"
import { queryPublicCv } from "@/modules/api/graphql/queries/query-public-cv"
import { publicCvNameOf } from "@/modules/public-cv-head"

/** How long a head may wait for the CV before it falls back to the generic words. */
const HEAD_READ_TIMEOUT_MS = 5_000

/** The only two facts of a CV a link preview shows (owner): the learner's name and the number of verified lines. */
export type PublicCvHead = { readonly name: string; readonly count: number }

/**
 * Reads the head of one link as a signed-out reader, fresh on every call, through the same query as the page. A CV that
 * is private, withdrawn or missing and a read that fails all answer `undefined`, so a head never tells them apart.
 */
export const readPublicCvHead = async (
    slug: string,
    locale: string,
    neutral: string,
): Promise<PublicCvHead | undefined> => {
    try {
        const { data } = await queryPublicCv({
            request: { slug: decodeURIComponent(slug), locale },
            signal: AbortSignal.timeout(HEAD_READ_TIMEOUT_MS),
            isAnonymous: true,
        })
        if (data === undefined) return undefined
        return { name: publicCvNameOf(data.publicCv.displayName, neutral), count: data.publicCv.lines.length }
    } catch {
        return undefined
    }
}

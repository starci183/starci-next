import type { Metadata } from "next"
import { PublicCvPage, publicCvMetadata } from "@/features/pages/PublicCvPage"
import type { ReactElement } from "react"

type RouteParams = { readonly locale: string; readonly slug: string }

/** The route's framework inputs: the locale and the segment. */
type PageProps = { readonly params: Promise<RouteParams> }

/** The document head of this page: the owner's name and count, the preview image, and noindex. */
export const generateMetadata = async (props: PageProps): Promise<Metadata> => {
    const { slug, locale } = await props.params
    return publicCvMetadata(slug, locale)
}

/** The public CV slot: it hands the segment to its page and nothing else. */
const Page = async (props: PageProps): Promise<ReactElement> => <PublicCvPage slug={(await props.params).slug} />

export default Page

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { PublicCv, PublicCvMissing } from "@/components/blocks/PublicCv"
import type { ReactElement } from "react"

/** What the route hands the page: the segment of the address. */
type PublicCvPageProps = { readonly slug: string }

/**
 * The document head of a public CV: the generic StarCi head and `noindex` until the owner rules on search engines,
 * so the head never leaks whether a link exists or is private.
 */
export const publicCvMetadata = async (): Promise<Metadata> => {
    const t = await getTranslations("app.publicCv")
    const robots = { index: false, follow: false }
    return { title: t("pageTitle"), robots }
}

/**
 * The public CV page of one learner: mounts the connected {@link PublicCv} block, which reads the slug via SWR and
 * draws the verified lines or the not-found notice.
 */
export const PublicCvPage = (props: PublicCvPageProps): ReactElement => <PublicCv slug={props.slug} />

/** The not-found page of a public CV: the same notice for a wrong link and a private CV. */
export const PublicCvNotFoundPage = (): ReactElement => <PublicCvMissing />

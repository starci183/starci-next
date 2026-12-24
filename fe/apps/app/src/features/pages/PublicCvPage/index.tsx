import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { PublicCv, PublicCvMissing } from "@/components/blocks/PublicCv"
import { readPublicCvHead } from "@/hooks/publicCv/publicCv.server"
import { publicCvTitleOf } from "@/modules/public-cv-head"
import type { ReactElement } from "react"

/** What the route hands the page: the segment of the address. */
type PublicCvPageProps = { readonly slug: string }

/**
 * The document head of a public CV: the learner's name and the number of verified lines (owner), always `noindex`.
 * A link that is private or missing, or whose read fails, keeps the generic title, so the head never tells them apart.
 */
export const publicCvMetadata = async (slug: string, locale: string): Promise<Metadata> => {
    const t = await getTranslations("app.publicCv")
    const robots = { index: false, follow: false }
    const head = await readPublicCvHead(slug, locale, t("neutralName"))
    if (head === undefined) return { title: t("pageTitle"), robots }
    const description = head.count === 0 ? t("publicLine") : t("verifiedCount", { count: head.count })
    return { title: { absolute: publicCvTitleOf(t, head.name) }, description, robots }
}

/**
 * The public CV page of one learner: mounts the connected {@link PublicCv} block, which reads the slug via SWR and
 * draws the verified lines or the not-found notice.
 */
export const PublicCvPage = (props: PublicCvPageProps): ReactElement => <PublicCv slug={props.slug} />

/** The not-found page of a public CV: the same notice for a wrong link and a private CV. */
export const PublicCvNotFoundPage = (): ReactElement => <PublicCvMissing />

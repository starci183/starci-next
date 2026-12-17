import { ImageResponse } from "next/og"
import { siteUrl } from "@/modules/config"
import en from "@/modules/i18n/messages/en.json"
import vi from "@/modules/i18n/messages/vi.json"
import type { ReactElement } from "react"

/** The catalogs the preview reads straight from: a metadata image route has no request scope for the translator of the pages. */
const CATALOGS: Readonly<Record<string, typeof vi>> = { vi, en }

/** Reads one namespace of the catalog of a locale, filling the `{name}` marks of a message; the same call shape as the page translator. */
const translatorOf =
    (locale: string, namespace: "publicCv") =>
    (key: string, values: Readonly<Record<string, string | number>> = {}): string => {
        const catalog: Readonly<Record<string, unknown>> = (CATALOGS[locale] ?? vi).app[namespace]
        const message = key
            .split(".")
            .reduce<unknown>(
                (node, part) => (typeof node === "object" && node !== null ? Reflect.get(node, part) : undefined),
                catalog,
            )
        return Object.entries(values).reduce(
            (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
            typeof message === "string" ? message : key,
        )
    }

/** The size every platform asks of a link preview. */
export const size = { width: 1200, height: 630 }

/** The format of the preview. */
export const contentType = "image/png"

/** The text alternative of the preview image. */
export const alt = "StarCi Next"

/** The words of the preview, resolved for the locale of the link. */
type PublicCvImageWords = {
    readonly brand: string
    readonly badge: string
    readonly generic: string
}

type HeadProps = { readonly words: PublicCvImageWords }

/** The head every preview shares: the brand mark and the verified badge. */
const Head = (props: HeadProps): ReactElement => (
    <div tw="flex items-center justify-between w-full">
        <div tw="flex items-center">
            <div tw="flex items-center justify-center w-11 h-11 rounded-xl bg-black text-white text-2xl font-bold mr-3.5">
                S
            </div>
            <div tw="flex text-3xl font-bold text-black">{props.words.brand}</div>
        </div>
        <div tw="flex px-4 py-2 rounded-full border border-current text-xl font-semibold text-black">
            {props.words.badge}
        </div>
    </div>
)

type CardProps = {
    readonly words: PublicCvImageWords
    readonly address: string
    readonly children: ReactElement
}

/** The card around a preview: white, one hairline, the head on top and the address at the foot. */
const Card = (props: CardProps): ReactElement => (
    <div tw="flex flex-col justify-between w-full h-full p-14 bg-white border-2 border-current text-black">
        <Head words={props.words} />
        {props.children}
        <div tw="flex text-xl opacity-60">{props.address}</div>
    </div>
)

/** The 1200 by 630 preview card for a public CV link, with no private details exposed in the static preview. */
const genericOf = (words: PublicCvImageWords, address: string): ReactElement => (
    <Card words={words} address={address}>
        <div tw="flex text-5xl font-bold leading-tight">{words.generic}</div>
    </Card>
)

type RouteParams = { readonly locale: string; readonly slug: string }

/** The route's framework inputs: the locale and the slug of the address. */
type ImageProps = { readonly params: Promise<RouteParams> }

/** The preview a pasted CV link shows: the StarCi verified CV card with the canonical link address. */
const Image = async (props: ImageProps): Promise<ImageResponse> => {
    const { locale, slug } = await props.params
    const t = translatorOf(locale, "publicCv")
    const address = `${new URL(siteUrl()).host}/cv/${slug}`
    return new ImageResponse(
        genericOf(
            {
                brand: t("imageBrand"),
                badge: t("imageBadge"),
                generic: t("imageGeneric"),
            },
            address,
        ),
        size,
    )
}

export default Image

import { ImageResponse } from "next/og"
import { readPublicCv } from "@/modules/api/rest/cv/public-cv"
import { siteUrl } from "@/modules/config"
import en from "@/modules/i18n/messages/en.json"
import vi from "@/modules/i18n/messages/vi.json"
import type { ReactElement } from "react"

/** The catalogs the preview reads straight from: a metadata image route has no request scope for the translator of the pages. */
const CATALOGS: Readonly<Record<string, typeof vi>> = { vi, en }

/** Reads one namespace of the catalog of a locale, filling the `{name}` marks of a message; the same call shape as the page translator. */
const translatorOf =
    (locale: string, namespace: "publicCv" | "experience") =>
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

/** How many signed lines the preview shows before "and N more". */
const SHOWN_LINES = 3

/** The words of the preview, resolved for the locale of the link. */
type PublicCvImageWords = {
    readonly brand: string
    readonly badge: string
    readonly generic: string
    readonly trail: string
    readonly count: (count: number) => string
    readonly more: (count: number) => string
    readonly part: (part: string) => string
}

/** What the preview is built from: the link and the words. */
type PublicCvImageInput = {
    readonly slug: string
    readonly locale: string
    readonly words: PublicCvImageWords
}

/** The first letters of a name: up to two, from its first and last word. */
const initialsOf = (name: string): string => {
    const words = name
        .trim()
        .split(/\s+/u)
        .filter((word) => word !== "")
    const first = words[0]?.[0] ?? ""
    const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : ""
    return `${first}${last}`.toUpperCase()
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

/** The preview of a link with no CV or a private one: the generic card, with no name and no sign that a CV exists. */
const genericOf = (words: PublicCvImageWords, address: string): ReactElement => (
    <Card words={words} address={address}>
        <div tw="flex text-5xl font-bold leading-tight">{words.generic}</div>
    </Card>
)

/**
 * The 1200 by 630 preview of a public CV, read from the same `publicCv` the page reads: the initials, the name, the signed count and
 * sources, the first three lines with "and N more", and the trust trail. A missing, private or unreachable CV gets the generic card.
 */
const publicCvImageOf = async (input: PublicCvImageInput): Promise<ReactElement> => {
    const address = `${new URL(siteUrl()).host}/cv/${input.slug}`
    const read = await readPublicCv(input.slug, input.locale)
    if (read.status !== "found") return genericOf(input.words, address)
    const { cv } = read
    const sources = [...new Set(cv.lines.map((line) => line.source))].map((source) => input.words.part(source)).join(", ")
    const lines = cv.lines.slice(0, SHOWN_LINES)
    const hidden = cv.lines.length - lines.length
    return (
        <Card words={input.words} address={address}>
            <div tw="flex flex-col">
                <div tw="flex items-center mb-7">
                    <div tw="flex items-center justify-center w-24 h-24 rounded-full border border-current text-4xl font-bold mr-7">
                        {initialsOf(cv.displayName)}
                    </div>
                    <div tw="flex flex-col">
                        <div tw="flex text-5xl font-bold mb-1.5">{cv.displayName}</div>
                        <div tw="flex text-2xl opacity-60">
                            {[input.words.count(cv.lines.length), sources].filter((part) => part !== "").join(" · ")}
                        </div>
                    </div>
                </div>
                <div tw="flex flex-col mb-7">
                    {lines.map((line) => (
                        <div key={line.verificationCode} tw="flex text-2xl leading-snug mb-3">
                            {line.line.replaceAll("**", "")}
                        </div>
                    ))}
                    {hidden > 0 ? <div tw="flex text-2xl opacity-60">{input.words.more(hidden)}</div> : null}
                </div>
                <div tw="flex text-xl font-semibold text-black">{input.words.trail}</div>
            </div>
        </Card>
    )
}

type RouteParams = { readonly locale: string; readonly slug: string }

/** The route's framework inputs: the locale and the slug of the address. */
type ImageProps = { readonly params: Promise<RouteParams> }

/** The preview a pasted CV link shows: the owner and the signed lines when the CV is public, the generic StarCi card when it is not. */
const Image = async (props: ImageProps): Promise<ImageResponse> => {
    const { locale, slug } = await props.params
    const t = translatorOf(locale, "publicCv")
    const parts = translatorOf(locale, "experience")
    return new ImageResponse(
        await publicCvImageOf({
            slug,
            locale,
            words: {
                brand: t("imageBrand"),
                badge: t("imageBadge"),
                generic: t("imageGeneric"),
                trail: t("imageTrail"),
                count: (count: number) => t("imageCount", { count }),
                more: (count: number) => t("imageMore", { count }),
                part: (part: string) => parts(`part.${part}`),
            },
        }),
        size,
    )
}

export default Image

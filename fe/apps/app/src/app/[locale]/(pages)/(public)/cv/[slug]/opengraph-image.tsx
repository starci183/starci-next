import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"
import { createTranslator } from "next-intl"
import { PreviewLogo, PreviewTickGlyph } from "@starci-next/ui/server"
import en from "@/modules/i18n/messages/en.json"
import vi from "@/modules/i18n/messages/vi.json"
import { readPublicCvHead, type PublicCvHead } from "@/hooks/publicCv/publicCv.server"
import type { ReactElement } from "react"

/** The catalogs the preview reads straight from: a metadata image route has no request scope for the translator of the pages. */
const CATALOGS: Readonly<Record<string, typeof vi>> = { vi, en }

/** The size every platform asks of a link preview. */
export const size = { width: 1200, height: 630 }

/** The format of the preview. */
export const contentType = "image/png"

/** The text alternative of the preview image. */
export const alt = "StarCi Next"

/**
 * The picture is made again on every request and is not stored by us: a CV taken back shows the generic card at the next
 * request. A copy a social network already holds is out of our reach.
 */
export const dynamic = "force-dynamic"

const CACHE_HEADERS = { "Cache-Control": "no-store" }

/**
 * The brand violet as `brand.css` writes it for text on white (the light theme stands first), so the picture follows the
 * brand file; the image renderer reads no CSS variables.
 */
const brandViolet = async (): Promise<string> => {
    const css = await readFile(join(process.cwd(), "src/modules/brand/brand.css"), "utf8")
    const violet = /--accent-soft-foreground:\s*(#[0-9a-f]{6})/.exec(css)?.[1]
    if (violet === undefined) throw new Error("brand.css states no --accent-soft-foreground")
    return violet
}

/** The logo the app's header draws, as a data URL: the image renderer fetches no file of the app. */
const brandLogo = async (): Promise<string> =>
    `data:image/png;base64,${(await readFile(join(process.cwd(), "public/brand/logo.png"))).toString("base64")}`

/** The longest title that stands in the large size on two lines; a longer one steps down and is cut with an ellipsis. */
const LARGE_TITLE_LENGTH = 26
const TITLE_LENGTH = 46

/** A title cut to two lines of the card: the renderer's utility classes state no line clamp. */
const clipped = (title: string): string =>
    title.length <= TITLE_LENGTH ? title : `${title.slice(0, TITLE_LENGTH).trimEnd()}…`

/** The card: nothing on it is smaller than 28px, so it still reads when a feed shows it 340px wide. */
type CardProps = {
    readonly brand: string
    readonly title: string
    readonly line: string
    readonly isVerified: boolean
    readonly violet: string
    readonly logo: string
}

const Card = (props: CardProps): ReactElement => (
    <div tw={`flex flex-col justify-between w-full h-full p-16 text-white bg-[${props.violet}]`}>
        <div tw="flex items-center justify-between w-full">
            <div tw="flex items-center">
                <div tw="flex w-20 h-20 rounded-full bg-white mr-5">
                    <PreviewLogo source={props.logo} />
                </div>
                <div tw="flex text-5xl">{props.brand}</div>
            </div>
            {props.isVerified ? (
                <div tw={`flex items-center justify-center w-24 h-24 rounded-full bg-white text-[${props.violet}]`}>
                    <PreviewTickGlyph />
                </div>
            ) : null}
        </div>
        <div tw="flex flex-col w-full">
            <div
                tw={`block w-full leading-tight break-words ${props.title.length > LARGE_TITLE_LENGTH ? "text-7xl" : "text-8xl"}`}
            >
                {clipped(props.title)}
            </div>
            {props.line === "" ? null : <div tw="flex mt-4 text-5xl">{props.line}</div>}
        </div>
    </div>
)

type RouteParams = { readonly locale: string; readonly slug: string }

/** The route's framework inputs: the locale and the slug of the address. */
type ImageProps = { readonly params: Promise<RouteParams> }

/**
 * The preview a pasted CV link shows: the learner's name and the number of verified lines, nothing else of the CV. A link
 * that is private or missing, or whose read fails, shows the same generic card.
 */
const Image = async (props: ImageProps): Promise<ImageResponse> => {
    const { locale, slug } = await props.params
    const t = createTranslator({ locale, messages: CATALOGS[locale] ?? vi, namespace: "app.publicCv" })
    const head: PublicCvHead | undefined = await readPublicCvHead(slug, locale, t("neutralName"))
    const words =
        head === undefined
            ? { title: t("imageGeneric"), line: "", isVerified: true }
            : {
                  title: head.name,
                  line: head.count === 0 ? t("publicLine") : t("verifiedCount", { count: head.count }),
                  isVerified: head.count > 0,
              }
    const [violet, logo] = await Promise.all([brandViolet(), brandLogo()])
    return new ImageResponse(<Card brand={t("imageBrand")} violet={violet} logo={logo} {...words} />, {
        ...size,
        headers: CACHE_HEADERS,
    })
}

export default Image

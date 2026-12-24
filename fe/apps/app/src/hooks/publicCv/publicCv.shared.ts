import type { PublicCvRecord } from "@/hooks/swr"
import { staticsUrl } from "@/modules/config"
import type { PublicCvFigureView, PublicCvSourceView } from "@/modules/types"

/** How many lines show before "Show more": ten, six on a phone. */
export const PUBLIC_CV_LIMIT = { wide: 10, phone: 6 } as const

/** A list this short, or shorter, says under it that the CV grows as the teacher signs more. */
export const PUBLIC_CV_SHORT_LIST = 2

/** The value of the chip that shows every source. */
export const ALL_SOURCES = "all"

/** The sources in the order the chips list them. */
export const PUBLIC_CV_SOURCES: ReadonlyArray<string> = ["essentials", "projects", "harness", "incidents", "practice"]

/** The kinds of proof the catalog words; any other kind reads as the generic proof. */
export const PUBLIC_CV_EVIDENCE: ReadonlySet<string> = new Set([
    "ci-attested",
    "cli-scenario",
    "server-probe",
    "proved-lesson",
    "practice-accepted",
])

/** One line of the read, as the API answers it. */
export type PublicCvLine = PublicCvRecord["lines"][number]

/** The source filter of a CV with its counts, in catalog order; none unless the lines come from two sources or more, since filtering one source shows the same list. */
export const sourcesOf = (
    lines: ReadonlyArray<PublicCvLine>,
    labelOf: (source: string) => string,
): ReadonlyArray<PublicCvSourceView> => {
    const sources = PUBLIC_CV_SOURCES.map((id) => ({
        id,
        label: labelOf(id),
        count: lines.filter((line) => line.source === id).length,
    })).filter((source) => source.count > 0)
    return sources.length < 2 ? [] : sources
}

/** The lines of one source, or all of them. */
export const linesOfSource = (lines: ReadonlyArray<PublicCvLine>, source: string): ReadonlyArray<PublicCvLine> =>
    source === ALL_SOURCES ? lines : lines.filter((line) => line.source === source)

/** The newest signing date of a CV: the lines come newest first. */
export const newestSignedAt = (lines: ReadonlyArray<PublicCvLine>): string | undefined => lines[0]?.signedAt

/** Codes indicating a public CV link does not exist or is private. */
export const PUBLIC_CV_MISSING_CODES: ReadonlySet<string> = new Set([
    "PROFILE_CV_NOT_FOUND",
    "HTTP_SECURITY_REQUEST_INVALID",
])

type ShareProvider = {
    readonly id: string
    readonly name: string
    readonly buildUrl: (encoded: string) => string
    /** The staticsKey of the product's own mark under `statics/logos/`. */
    readonly markKey: string
}

/**
 * The targets of the share sheet with their marks. The LinkedIn and Facebook marks are the shapes of simple-icons 13.21.0
 * (CC0-1.0) in the brands' own colours, white behind the cut-out letter; the Zalo mark is the file NIVO ships. The names
 * and marks are their owners' trademarks. Never recolour or reshape them.
 */
const SHARE_PROVIDERS: ReadonlyArray<ShareProvider> = [
    {
        id: "linkedin",
        name: "LinkedIn",
        markKey: "logos/linkedin.svg",
        buildUrl: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    },
    {
        id: "facebook",
        name: "Facebook",
        markKey: "logos/facebook.svg",
        buildUrl: (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    },
    { id: "zalo", name: "Zalo", markKey: "logos/zalo.svg", buildUrl: (u) => `https://zalo.me/share?url=${u}` },
]

type ShareTarget = { readonly id: string; readonly label: string; readonly href: string; readonly markSrc: string }

/** Builds the external share targets for a public CV URL. */
export const shareTargetsOf = (url: string): ReadonlyArray<ShareTarget> => {
    const encoded = encodeURIComponent(url)
    return SHARE_PROVIDERS.map((provider) => ({
        id: provider.id,
        label: provider.name,
        href: provider.buildUrl(encoded),
        markSrc: staticsUrl(provider.markKey),
    }))
}

const noop = (): void => undefined

/** No-op subscription for static browser capability external stores. */
export const subscribeNothing = (): (() => void) => noop

/** The four figures over the lines: every signed line, then by the part that made it. */
export const cvFiguresOf = (
    lines: ReadonlyArray<PublicCvLine>,
    t: (key: "figSigned" | "figEssentials" | "figProjects") => string,
    partOf: (source: string) => string,
): ReadonlyArray<PublicCvFigureView> => {
    const count = (...sources: ReadonlyArray<string>) => lines.filter((line) => sources.includes(line.source)).length
    // The last figure names the sources it counts with the words the rows use.
    const drills = ["harness", "practice", "incidents"]
    const held = drills.filter((source) => count(source) > 0)
    const drillTerm = (held.length === 0 ? ["practice"] : held).map((source) => partOf(source)).join(" · ")
    return [
        { id: "signed", term: t("figSigned"), value: lines.length },
        { id: "essentials", term: t("figEssentials"), value: count("essentials") },
        { id: "projects", term: t("figProjects"), value: count("projects") },
        { id: "practice", term: drillTerm, value: count(...drills) },
    ]
}

"use client"

import { useLocaleSwitch } from "@/hooks/locale"
import { usePublicCvLabels, usePublicCvView } from "@/hooks/publicCv"
import { useSlotLabels } from "@/hooks/slot"
import { useSignInModalStore } from "@/hooks/zustand/signInModal"
import { staticsBase } from "@/modules/config"
import type { PublicCvRecord as PublicCvRead } from "@/hooks/swr"
import { PUBLIC_CV_PLACEHOLDER, PublicCvBase } from "./component"

/** What the route hands the block: the slug of the address, and optional initial data. */
type PublicCvProps = { readonly slug: string; readonly initial?: PublicCvRead | undefined }

const NOOP = (): void => undefined

/** The public CV: reads one slug without a session, filters and folds its signed lines, and holds the share sheet. */
export const PublicCv = (props: PublicCvProps) => {
    const cv = usePublicCvView(props)
    const language = useLocaleSwitch()
    const setSignInOpen = useSignInModalStore((state) => state.setOpen)
    return (
        <PublicCvBase
            shape={cv.shape === "notFound" ? "notFound" : "read"}
            props={{
                slot: cv.slot,
                placeholder: PUBLIC_CV_PLACEHOLDER,
                slotLabels: cv.slotLabels,
                labels: cv.labels,
                share: cv.shareLabels,
                source: cv.source,
                isShareOpen: cv.isShareOpen,
                isPhone: cv.isPhone,
                canShare: cv.canShare,
                url: cv.url,
                previewSrc: cv.previewSrc,
                staticsBaseUrl: staticsBase(),
                topBar: {
                    brand: cv.labels.brand,
                    logoSrc: cv.labels.logoSrc,
                    homeHref: cv.labels.homeHref,
                    signIn: cv.labels.signIn,
                    language: {
                        label: language.label,
                        locale: language.locale,
                        isPending: language.isPending,
                        options: language.options,
                    },
                },
            }}
            on={{
                retry: cv.retry,
                chooseSource: cv.chooseSource,
                showMore: cv.showMore,
                setShareOpen: cv.setShareOpen,
                shareNative: cv.shareNative,
                chooseLanguage: language.choose,
                openSignIn: () => setSignInOpen(true),
            }}
        />
    )
}

/** The not-found page of a public CV: one sentence for a wrong link and a private CV alike, in the shared not-found notice. */
export const PublicCvMissing = () => {
    const labels = usePublicCvLabels()
    const slotLabels = useSlotLabels()("")
    return (
        <PublicCvBase
            shape="notFound"
            props={{
                slot: { isEmpty: true },
                placeholder: PUBLIC_CV_PLACEHOLDER,
                slotLabels,
                labels,
                share: { title: "", linkLabel: "", closeLabel: "", previewHost: "", previewTitle: "", previewAlt: "", previewFailed: "", other: "", targets: [] },
                source: "all",
                isShareOpen: false,
                isPhone: false,
                canShare: false,
                url: "",
                previewSrc: "",
                staticsBaseUrl: staticsBase(),
                isStandaloneNotFound: true,
                topBar: {
                    brand: labels.brand,
                    logoSrc: labels.logoSrc,
                    homeHref: labels.homeHref,
                    signIn: labels.signIn,
                    language: { label: "", locale: "en", isPending: false, options: [] },
                },
            }}
            on={{
                retry: NOOP,
                chooseSource: NOOP,
                showMore: NOOP,
                setShareOpen: NOOP,
                shareNative: NOOP,
                chooseLanguage: NOOP,
                openSignIn: NOOP,
            }}
        />
    )
}

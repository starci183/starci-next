import type {
    DataSlot,
    PublicCvLabels,
    PublicCvScreenView,
    PublicCvShareLabels,
    SlotLabels,
} from "@/modules/types"

/** One language menu option in the public top bar. */
export interface PublicCvLanguageOption {
    readonly value: string
    readonly label: string
    readonly name: string
}

/** Language selector state for the public CV top bar. */
export interface PublicCvLanguage {
    readonly label: string
    readonly locale: string
    readonly isPending: boolean
    readonly options: ReadonlyArray<PublicCvLanguageOption>
}

/** Public top bar branding and language atoms. */
export interface PublicCvTopBarData {
    readonly brand: string
    readonly logoSrc: string
    readonly homeHref: string
    readonly signIn: string
    readonly language: PublicCvLanguage
}

/** Resolved view data for {@link PublicCvBase}. */
export interface PublicCvData {
    readonly slot: DataSlot<PublicCvScreenView>
    readonly placeholder: PublicCvScreenView
    readonly slotLabels: SlotLabels
    readonly labels: PublicCvLabels
    readonly share: PublicCvShareLabels
    readonly source: string
    readonly isShareOpen: boolean
    readonly isPhone: boolean
    readonly canShare: boolean
    readonly url: string
    readonly previewSrc: string
    readonly staticsBaseUrl: string
    readonly topBar: PublicCvTopBarData
    readonly isStandaloneNotFound?: boolean
}

/** Actions handled by {@link PublicCvBase}. */
export interface PublicCvHandlers {
    readonly retry: () => void
    readonly chooseSource: (source: string) => void
    readonly showMore: () => void
    readonly setShareOpen: (isOpen: boolean) => void
    readonly shareNative: () => void
    readonly chooseLanguage: (locale: string) => void
    readonly openSignIn: () => void
}

/** Props for {@link PublicCvBase}. */
export interface PublicCvBaseProps {
    readonly shape: "read" | "notFound"
    readonly props: PublicCvData
    readonly on: PublicCvHandlers
}

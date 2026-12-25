import type { DataSlot, DevicesPairStep, SlotLabels } from "@starci-next/ui"

/** One access token of the learner as the list shows it. */
export type ConnectAiToken = {
    readonly id: string
    readonly name: string
    readonly detail: string
    readonly isRevoking: boolean
}

/** One assistant with its setup steps. */
export type ConnectAiGuide = {
    readonly id: string
    readonly title: string
    readonly steps: ReadonlyArray<DevicesPairStep>
}

/** The fixed words of the screen. */
export type ConnectAiLabels = {
    readonly pageHeading: string
    readonly pageSub: string
    readonly endpointTitle: string
    readonly endpointHint: string
    readonly tokensTitle: string
    readonly tokensEmpty: string
    readonly tokensEmptyText: string
    readonly tokensLimit: string
    readonly nameLabel: string
    readonly namePlaceholder: string
    readonly create: string
    readonly creating: string
    readonly createNeedsName: string
    readonly revoke: string
    /** The word on a token whose revoke is under way. */
    readonly revoking: string
    /** Names the menu of one token's row. */
    readonly rowMenu: (name: string) => string
    readonly revokeText: string
    readonly revokeConfirm: string
    readonly revokeKeep: string
    readonly createdTitle: string
    readonly createdHint: string
    readonly dismiss: string
    readonly canTitle: string
    readonly canText: string
    readonly cannotTitle: string
    readonly cannotText: string
    readonly oauthTitle: string
    readonly oauthNote: string
    readonly guidesTitle: string
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
    readonly createTitle: string
    readonly cancel: string
    readonly closeLabel: string
    readonly claudeSummary: string
    readonly codexSummary: string
    readonly chatgptSummary: string
    readonly boundarySummary: string
}

/** The connect ai data of the connect screen. */
export interface ConnectAiData {
    readonly labels: ConnectAiLabels
    readonly slotLabels: SlotLabels
    readonly endpoint: string
    readonly guides: ReadonlyArray<ConnectAiGuide>
    readonly tokens: DataSlot<ReadonlyArray<ConnectAiToken>>
    readonly placeholder: ReadonlyArray<ConnectAiToken>
    readonly name: string
    /** The dialog was submitted with no name: the field says so. */
    readonly isNameMissing: boolean
    readonly isCreating: boolean
    readonly createdSecret: string | undefined
    readonly notice: string
    readonly isCreateOpen: boolean
    /** The question before a token is revoked, naming the token it is about. */
    readonly revokeTitle: string
    readonly isRevokeOpen: boolean
}

/** The connect ai handlers of the connect screen. */
export interface ConnectAiHandlers {
    readonly changeName: (value: string) => void
    readonly create: () => void
    readonly askRevoke: (id: string) => void
    readonly confirmRevoke: () => void
    readonly closeRevoke: () => void
    readonly dismissCreated: () => void
    readonly retry: () => void
    readonly openCreate: (isOpen: boolean) => void
}

/** Props for {@link ConnectAiBase}. */
export type ConnectAiBaseProps = {
    readonly props: ConnectAiData
    readonly on: ConnectAiHandlers
}

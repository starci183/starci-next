import type { DataSlot, SlotLabels } from "../SlotView"
import type { DevicesPairStep } from "../StepRows"

/** One paired device, already in words. */
export type DeviceRow = {
    readonly id: string
    readonly name: string
    readonly detail: string
    readonly isOnline: boolean
    readonly isRevoking: boolean
}

/** One rule of what the CLI may and may not do. */
export type DevicesRule = {
    readonly id: string
    readonly text: string
    readonly note: string | undefined
    readonly isAllowed: boolean
}

/** One common error of the install, with what to do. */
export type DevicesInstallError = { readonly id: string; readonly title: string; readonly note: string }

/** What follows the three pairing steps: the tasks of a machine that has StarCi Relay, then the common errors of the install. */
export type DevicesRelayGuide = {
    readonly tasks: ReadonlyArray<DevicesPairStep>
    readonly errors: ReadonlyArray<DevicesInstallError>
}

/** The pending pairing the learner is about to confirm, in words. */
export type DevicePreview = { readonly name: string; readonly system: string; readonly expires: string }

/** What each closed row of the screen answers, in words. */
export type DevicesSummaries = {
    readonly connectMore: string
    readonly tasks: string
    readonly errors: string
    readonly rules: string
}

/** The fixed words of the screen. */
export type DevicesLabels = {
    readonly pageTitle: string
    readonly crumbLabel: string
    readonly crumbProfile: string
    readonly crumbHref: string
    readonly connect: string
    readonly connectNewTitle: string
    readonly pairedTitle: string
    readonly emptyTitle: string
    readonly emptyText: string
    readonly online: string
    readonly offline: string
    readonly revoke: string
    /** Stands in a machine's line while its revoke is on the way. */
    readonly revoking: string
    /** The accessible name of a machine's menu of further commands. */
    readonly rowMenu: (name: string) => string
    readonly revokeTitle: (name: string) => string
    readonly revokeText: string
    readonly revokeConfirm: string
    readonly revokeKeep: string
    readonly rulesTitle: string
    readonly tasksTitle: string
    readonly installErrorsTitle: string
    readonly guideLabel: string
    readonly connectMoreTitle: string
    readonly allowed: string
    readonly denied: string
    readonly closeLabel: string
    readonly dialogTitle: string
    readonly codeLabel: string
    readonly codePlaceholder: string
    readonly previewName: string
    readonly previewSystem: string
    readonly previewExpires: string
    readonly previewHint: string
    readonly confirm: string
    readonly confirming: string
    readonly cancel: string
    readonly limitTitle: string
    /** What to do about a full plan; absent while the server has not said the limits. */
    readonly limitText: string | undefined
    readonly plansLabel: string
    /** The row that leads to the page holding the MCP address, the access tokens and the commands. */
    readonly connectAiTitle: string
    readonly connectAiText: string
    readonly connectAiAction: string
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
}

/** What the connect dialog holds: the typed code, the machine it names, and the outcome of the last step. */
export type ConnectDialogView = {
    readonly isOpen: boolean
    readonly code: string
    readonly preview: DevicePreview | undefined
    /** What is wrong with the code, said on its field: not whole yet, or no pairing has it. */
    readonly codeProblem: string | undefined
    /** The machine behind the code is being read. */
    readonly isReading: boolean
    readonly isConfirming: boolean
    /** The words of a refused confirm, or empty. */
    readonly notice: string
    readonly isLimit: boolean
}

type DevicesPairBasePropsOn = {
    readonly openConnect: (isOpen: boolean) => void
    readonly changeCode: (value: string) => void
    readonly confirm: () => void
    /** Asks before this machine is revoked. */
    readonly askRevoke: (id: string) => void
    readonly cancelRevoke: () => void
    readonly confirmRevoke: () => void
    readonly retry: () => void
}

type DevicesPairBasePropsProps = {
    readonly labels: DevicesLabels
    readonly slotLabels: SlotLabels
    /** The sentence under the failure notice of the machines read. */
    readonly errorText: string
    /** The facts under the title: the machines used, the plan and what the CLI does. */
    readonly meta: (deviceCount: number | undefined) => string | undefined
    /** The words under the machine list: how many places are left, and what Premium adds; none until the server said the limits, and none when no place is left. */
    readonly caption: (deviceCount: number) => string | undefined
    /** Why the connect command is off: the plan holds no further machine and the server refuses one more. Undefined while a place is left. */
    readonly fullReason: (deviceCount: number) => string | undefined
    readonly steps: ReadonlyArray<DevicesPairStep>
    readonly guide: DevicesRelayGuide
    readonly rules: ReadonlyArray<DevicesRule>
    readonly summaries: DevicesSummaries
    readonly devices: DataSlot<ReadonlyArray<DeviceRow>>
    readonly placeholder: ReadonlyArray<DeviceRow>
    readonly dialog: ConnectDialogView
    /** The name of the machine the learner is about to revoke, while the question is on screen. */
    readonly revokingName: string | undefined
    /** Which machine could not be revoked, in words. */
    readonly revokeIssue: string | undefined
    /** The way to a larger plan; absent when the learner already holds the largest. */
    readonly plansHref: string | undefined
    readonly connectAiHref: string
}

/** Props for {@link DevicesPairBase}. */
export type DevicesPairBaseProps = {
    readonly props: DevicesPairBasePropsProps
    readonly on: DevicesPairBasePropsOn
}

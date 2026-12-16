import { LanguageMenu } from "@starci-next/ui"

/** One language entry shown in the switch menu. */
export interface LocaleSwitchOption {
    readonly value: string
    readonly label: string
    readonly name: string
}

/** The words, options and state of the language switch, resolved by the connected block. */
export interface LocaleSwitchData {
    readonly label: string
    readonly locale: string
    readonly isPending: boolean
    readonly options: ReadonlyArray<LocaleSwitchOption>
}

/** Actions handled by the connected language switch. */
export interface LocaleSwitchHandlers {
    readonly choose: (locale: string) => void
}

/** Props for {@link LocaleSwitchBase}. */
export interface LocaleSwitchBaseProps {
    readonly props: LocaleSwitchData
    readonly on: LocaleSwitchHandlers
}

/** Draws the language switch from resolved options: the round globe button that opens the VI/EN menu. */
export const LocaleSwitchBase = (props: LocaleSwitchBaseProps) => (
    <LanguageMenu
        label={props.props.label}
        value={props.props.locale}
        options={props.props.options}
        isDisabled={props.props.isPending}
        onChange={props.on.choose}
    />
)

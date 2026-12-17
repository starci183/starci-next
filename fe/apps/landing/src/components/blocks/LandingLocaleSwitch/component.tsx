import { LanguageMenu } from "@starci-next/ui"

/** One language option shown by the landing language switch. */
export interface LandingLocaleOption {
    readonly value: string
    readonly label: string
    readonly name: string
}

/** Resolved view state of the landing language switch. */
export interface LandingLocaleSwitchView {
    readonly label: string
    readonly locale: string
    readonly isPending: boolean
    readonly options: ReadonlyArray<LandingLocaleOption>
}

/** Command handlers of the landing language switch. */
export interface LandingLocaleSwitchOn {
    readonly choose: (locale: string) => void
}

/** The words, options and state of the language switch, resolved by the connected block. */
export interface LandingLocaleSwitchBaseProps {
    readonly props: LandingLocaleSwitchView
    readonly on: LandingLocaleSwitchOn
}

/** Draws the language switch from resolved options: the round globe button that opens the VI/EN menu. */
export const LandingLocaleSwitchBase = (props: LandingLocaleSwitchBaseProps) => (
    <LanguageMenu
        label={props.props.label}
        value={props.props.locale}
        options={props.props.options}
        isDisabled={props.props.isPending}
        onChange={props.on.choose}
    />
)

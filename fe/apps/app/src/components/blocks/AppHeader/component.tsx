import {
    Avatar,
    Button,
    DropdownMenu,
    IconButton,
    IdentityLockup,
    Switch,
    TopBar,
    useTopBarOverflowEntries,
    type DropdownMenuEntry,
    type DropdownMenuItem,
} from "@starci/grammar/common"
import { LanguageGlyph, languageMenuEntries, MoonGlyph, SunGlyph, WidthSlot } from "@starci-next/ui"
import type { AppHeaderBaseProps, AppHeaderLanguage, AppHeaderTheme } from "@/modules/types"

/** What the language menu reads: its words and state, and the command that chooses a language. */
type LanguageControlProps = {
    readonly language: AppHeaderLanguage
    readonly onChoose: (locale: string) => void
}

/** The single-select list of spoken languages: the language button's menu, and a section of the account menu on a phone. */
const languageEntriesOf = (props: LanguageControlProps): ReadonlyArray<DropdownMenuEntry> =>
    languageMenuEntries({
        label: props.language.label,
        value: props.language.locale,
        options: props.language.options,
        isDisabled: props.language.isPending,
        onChange: props.onChoose,
    })

/** The language menu: a tertiary glyph button that opens the single-select list of spoken languages. */
const LanguageControl = (props: LanguageControlProps) => {
    const { language } = props
    return (
        <DropdownMenu
            placement="bottom end"
            entries={languageEntriesOf(props)}
            trigger={
                <IconButton
                    source={LanguageGlyph}
                    label={language.label}
                    variant="border"
                    isDisabled={language.isPending}
                />
            }
        />
    )
}

/** What the theme switch reads: its name and state, and the command that sets the theme. */
type ThemeControlProps = {
    readonly theme: AppHeaderTheme
    readonly onChange: (isDark: boolean) => void
}

/** The light and dark switch, a sun on the thumb in light and a moon in dark. */
const ThemeControl = (props: ThemeControlProps) => (
    <Switch
        label={props.theme.label}
        isLabelHidden
        kind="toggle"
        isSelected={props.theme.isDark}
        onSelectedChange={props.onChange}
        thumbIcon={SunGlyph}
        selectedThumbIcon={MoonGlyph}
    />
)

/** The account's own rows: the identity row, the plan command and the profile for a signed-in reader; none while the session is unknown (its avatar is disabled) or for a guest, who has no account menu. */
const accountItemsOf = (props: AppHeaderBaseProps): ReadonlyArray<DropdownMenuItem> => {
    const { shape, props: p } = props
    switch (shape) {
        case "signedIn":
            return [
                { id: "identity", label: p.identity.title, description: p.identity.subtitle },
                { id: "plan", label: p.plan.label, href: p.plan.href },
                { id: "profile", label: p.profileLabel, href: p.profileHref },
            ]
        case "signedOut":
        case "unknown":
            return []
    }
}

/** What the account menu needs beside the header's own props: whether it also holds the settings a phone's bar has no place for. */
type AccountControlProps = AppHeaderBaseProps & { readonly hasSettings: boolean }

/** The entries of the account menu: the account's rows, on a phone the language and the theme, and sign out last. */
const accountEntriesOf = (props: AccountControlProps): ReadonlyArray<DropdownMenuEntry> => {
    const { props: p, on } = props
    const signOut: DropdownMenuItem = {
        id: "sign-out",
        label: p.signOutLabel,
        tone: "danger",
        isDisabled: p.signOutPending,
    }
    if (!props.hasSettings)
        return [{ kind: "section", id: "account", label: p.accountLabel, items: [...accountItemsOf(props), signOut] }]
    return [
        { kind: "section", id: "account", label: p.accountLabel, items: accountItemsOf(props) },
        ...languageEntriesOf({ language: p.language, onChoose: on.chooseLanguage }),
        {
            kind: "switch",
            id: "theme",
            label: p.theme.label,
            isSelected: p.theme.isDark,
            onChange: on.themeChange,
        },
        signOut,
    ]
}

/** The account menu: the signed-in reader's avatar with Premium and sign out, or a disabled avatar while the session is unknown. A guest has none: the bar's own button is the way in. */
const AccountControl = (props: AccountControlProps) => {
    const { shape, props: p } = props
    const overflow = useTopBarOverflowEntries()
    return (
        <DropdownMenu
            placement="bottom end"
            trigger={
                <Avatar
                    name={p.accountName}
                    size="md"
                    {...(p.accountAvatarUrl === undefined ? {} : { src: p.accountAvatarUrl })}
                    onPress={() => undefined}
                    isDisabled={shape === "unknown"}
                />
            }
            entries={[...accountEntriesOf(props), ...overflow]}
            onAction={(id) => {
                if (id === "sign-out") props.on.signOut()
            }}
        />
    )
}

/**
 * The trailing actions, in the shell bar's order: the language menu, the theme switch, then a guest's way to sign in or the account. A phone keeps
 * the account alone and its menu holds the language and the theme; a guest, who has no such menu, keeps the language beside the way to sign in.
 */
const Actions = (props: AppHeaderBaseProps) => {
    const language = <LanguageControl language={props.props.language} onChoose={props.on.chooseLanguage} />
    const theme = <ThemeControl theme={props.props.theme} onChange={props.on.themeChange} />
    switch (props.shape) {
        case "signedOut":
            return (
                <>
                    {language}
                    <WidthSlot wide={theme} />
                    <Button variant="border" onPress={props.on.signIn}>
                        {props.props.signInLabel}
                    </Button>
                </>
            )
        case "signedIn":
        case "unknown":
            return (
                <>
                    <WidthSlot wide={language} />
                    <WidthSlot wide={theme} />
                    <WidthSlot
                        wide={<AccountControl {...props} hasSettings={false} />}
                        compact={<AccountControl {...props} hasSettings />}
                    />
                </>
            )
    }
}

/**
 * Draws the shell's top bar, composed as the NIVO console bar (ConsoleHeader): the brand lockup (logo, name over a muted role and plan
 * line) at the start; at the end the round language button, the theme switch and the account menu, of which a phone keeps the account. The places of the app
 * stand in the sidebar on a wide screen and in the bottom bar on a phone. The streak lives in the learn page aside; the bell is a TopBar `customButtons` entry (0.37.15) the connected block adds when the app has a notifications page. Without reading the route, the session or the copy.
 */
export const AppHeaderBase = (props: AppHeaderBaseProps) => (
    <TopBar
        position="sticky"
        brand={
            <IdentityLockup
                title={props.props.brand.name}
                subtitle={props.props.brand.roleLine}
                logoSrc={props.props.brand.logoSrc}
                size="control"
                onPress={props.on.goHome}
            />
        }
        actions={<Actions {...props} />}
        {...(props.props.customButtons.length === 0 ? {} : { customButtons: props.props.customButtons })}
    />
)

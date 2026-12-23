import { Avatar, Button, Cluster, Heading, Stack, Text } from "@starci/grammar/common"
import { BrandLockup } from "../BrandLockup"
import { LanguageMenu } from "../LanguageMenu"
import { ShareAction } from "./share"
import type { PublicCvLabels, PublicCvScreenView, PublicCvShareLabels, PublicCvTopBarData } from "./types"

/** Props for {@link PublicCvTopBar}. */
interface PublicCvTopBarProps {
    readonly topBar: PublicCvTopBarData
    readonly onChooseLanguage: (locale: string) => void
    readonly onOpenSignIn: () => void
}

/** Props for {@link PublicCvHero}. */
interface PublicCvHeroProps {
    readonly view: PublicCvScreenView
    readonly share: PublicCvShareLabels
    readonly labels: PublicCvLabels
    readonly url: string
    readonly previewSrc: string
    readonly canShare: boolean
    readonly onShareNative: () => void
    readonly isPhone: boolean
    readonly isShareOpen: boolean
    readonly isLoading: boolean
    readonly onSetShareOpen: (isOpen: boolean) => void
}

/** Renders the unauthenticated top bar with brand lockup, language menu, and sign-in trigger. */
export const PublicCvTopBar = (props: PublicCvTopBarProps) => {
    const { topBar } = props
    return (
        <Cluster gap="row" align="center" justify="between">
            <BrandLockup brand={topBar.brand} logoSrc={topBar.logoSrc} homeHref={topBar.homeHref} size="header" />
            <Cluster gap="inline" align="center">
                <LanguageMenu
                    label={topBar.language.label}
                    value={topBar.language.locale}
                    options={topBar.language.options}
                    isDisabled={topBar.language.isPending}
                    onChange={props.onChooseLanguage}
                />
                <Button variant="border" onPress={props.onOpenSignIn}>
                    {topBar.signIn}
                </Button>
            </Cluster>
        </Cluster>
    )
}

/** Renders the CV owner hero section with avatar, metadata and, once there is a line to show, the share sheet. */
export const PublicCvHero = (props: PublicCvHeroProps) => (
    <Stack gap="row">
        <Cluster gap="inline" align="center" wrap={false}>
            <Avatar
                name={props.view.name}
                size="md"
                isLoading={props.isLoading}
                {...(props.view.avatarUrl === null ? {} : { src: props.view.avatarUrl })}
            />
            <Stack gap="identity">
                <Heading level={1} isLoading={props.isLoading}>
                    {props.view.name}
                </Heading>
                <Text tone="muted" isLoading={props.isLoading}>
                    {props.view.total === 0 && !props.isLoading ? props.labels.unverified : props.labels.verifiedBy}
                </Text>
                {props.view.facts === "" && !props.isLoading ? null : (
                    <Text tone="muted" isLoading={props.isLoading}>
                        {props.view.facts}
                    </Text>
                )}
            </Stack>
        </Cluster>
        {props.view.total === 0 && !props.isLoading ? null : (
            <Cluster gap="inline">
                <ShareAction
                    share={props.share}
                    labels={props.labels}
                    url={props.url}
                    previewSrc={props.previewSrc}
                    canShare={props.canShare}
                    onShareNative={props.onShareNative}
                    isPhone={props.isPhone}
                    isShareOpen={props.isShareOpen}
                    isLoading={props.isLoading}
                    onSetShareOpen={props.onSetShareOpen}
                />
            </Cluster>
        )}
    </Stack>
)

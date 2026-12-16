import {
    Avatar,
    Button,
    Cluster,
    CopyField,
    Drawer,
    Grid,
    Heading,
    Image,
    Popover,
    Stack,
    Text,
} from "@starci/grammar/common"
import { areaArt, ArtImage, BrandLockup, LanguageMenu } from "@starci-next/ui"
import type { PublicCvLabels, PublicCvScreenView, PublicCvShareLabels } from "@/modules/types"
import type { PublicCvTopBarData } from "./types"

/** Props for {@link PublicCvTopBar}. */
export interface PublicCvTopBarProps {
    readonly topBar: PublicCvTopBarData
    readonly onChooseLanguage: (locale: string) => void
    readonly onOpenSignIn: () => void
}

/** Props for {@link PublicCvHero}. */
export interface PublicCvHeroProps {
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
    readonly staticsBaseUrl: string
}

interface ShareBodyProps {
    readonly share: PublicCvShareLabels
    readonly labels: PublicCvLabels
    readonly url: string
    readonly previewSrc: string
    readonly canShare: boolean
    readonly onShareNative: () => void
}

interface ShareActionProps extends ShareBodyProps {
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

const ShareBody = (props: ShareBodyProps) => (
    <Stack gap="row">
        <CopyField
            label={props.share.linkLabel}
            isLabelHidden
            value={props.url}
            copyLabel={props.labels.copy}
            copiedLabel={props.labels.copied}
            copyErrorLabel={props.labels.copyError}
        />
        <Cluster gap="inline" wrap align="center">
            {props.share.targets.map((target) => (
                <Button key={target.id} variant="border" href={target.href} target="_blank" rel="noreferrer">
                    {target.label}
                </Button>
            ))}
            {props.canShare ? (
                <Button variant="border" onPress={props.onShareNative}>
                    {props.share.other}
                </Button>
            ) : null}
        </Cluster>
        <Text tone="muted">{props.share.previewTitle}</Text>
        <Image src={props.previewSrc} alt={props.share.previewAlt} ratio="16:9" fit="cover" />
    </Stack>
)

const ShareAction = (props: ShareActionProps) =>
    props.isPhone ? (
        <>
            <Button variant="primary" isLoading={props.isLoading} onPress={() => props.onSetShareOpen(true)}>
                {props.labels.share}
            </Button>
            <Drawer
                title={props.share.title}
                closeLabel={props.share.closeLabel}
                placement="bottom"
                showHandle
                isOpen={props.isShareOpen}
                onOpenChange={props.onSetShareOpen}
            >
                <ShareBody
                    share={props.share}
                    labels={props.labels}
                    url={props.url}
                    previewSrc={props.previewSrc}
                    canShare={props.canShare}
                    onShareNative={props.onShareNative}
                />
            </Drawer>
        </>
    ) : (
        <Popover
            title={props.share.title}
            placement="bottom"
            trigger={
                <Button variant="primary" isLoading={props.isLoading}>
                    {props.labels.share}
                </Button>
            }
            isOpen={props.isShareOpen}
            onOpenChange={props.onSetShareOpen}
        >
            <ShareBody
                share={props.share}
                labels={props.labels}
                url={props.url}
                previewSrc={props.previewSrc}
                canShare={props.canShare}
                onShareNative={props.onShareNative}
            />
        </Popover>
    )

/** Renders the CV owner hero section with avatar, metadata, share sheet, and illustration. */
export const PublicCvHero = (props: PublicCvHeroProps) => (
    <Grid
        kind="main-rail"
        primary={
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
                            {props.labels.verifiedBy}
                        </Text>
                        <Text tone="muted" isLoading={props.isLoading}>
                            {props.view.facts}
                        </Text>
                    </Stack>
                </Cluster>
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
            </Stack>
        }
        rail={<ArtImage asset={areaArt("cv")} base={props.staticsBaseUrl} />}
        railWidth="standard"
        align="start"
        collapsedOrder="primary-first"
        railPosition="trailing"
    />
)

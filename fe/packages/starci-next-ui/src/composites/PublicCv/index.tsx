import { Avatar, Cluster, Heading, Stack, Text } from "@starci/grammar/common"
import { ShareAction } from "./share"
import type { PublicCvLabels, PublicCvScreenView, PublicCvShareLabels } from "./types"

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

/** Renders the CV owner hero section with avatar, metadata and, once there is a line to show, the share sheet. */
export const PublicCvHero = (props: PublicCvHeroProps) => (
    <Cluster gap="row" align="center" justify="between" wrap>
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
        )}
    </Cluster>
)

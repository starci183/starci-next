import {
    Button,
    CopyField,
    Drawer,
    Image,
    Popover,
    ShareTargets,
    Stack,
    Text,
    type ShareTarget,
} from "@starci/grammar/common"
import { useState } from "react"
import { ShareGlyph } from "../../leaves/Icon"
import type { PublicCvLabels, PublicCvShareLabels } from "./types"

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

/** The picture a pasted link shows. An address that is missing or does not load is said in words, never left as an empty plate. */
const SharePreview = (props: Pick<ShareBodyProps, "share" | "previewSrc">) => {
    const [brokenSrc, setBrokenSrc] = useState<string>()
    if (props.previewSrc === "" || props.previewSrc === brokenSrc)
        return <Text tone="muted">{props.share.previewFailed}</Text>
    return (
        <Image
            src={props.previewSrc}
            alt={props.share.previewAlt}
            ratio="auto"
            onLoadStateChange={(state) => (state === "error" ? setBrokenSrc(props.previewSrc) : undefined)}
        />
    )
}

/** The side every mark is drawn at on its tile; each file fills its own viewBox, so one size draws them alike. */
const MARK_SIZE = 24

/** Where the link can be sent: each service with its own mark, then the system's own sheet where the browser has one. */
const targetsOf = (props: Pick<ShareBodyProps, "share" | "canShare" | "onShareNative">): ReadonlyArray<ShareTarget> => {
    const services = props.share.targets.map(({ id, label, href, markSrc }): ShareTarget => ({
        id,
        label,
        href,
        logo: <Image src={markSrc} alt="" width={MARK_SIZE} height={MARK_SIZE} />,
    }))
    if (!props.canShare) return services
    return [...services, { id: "other", label: props.share.other, source: ShareGlyph, onPress: props.onShareNative }]
}

const ShareBody = (props: ShareBodyProps) => (
    <Stack gap="row">
        <Stack gap="identity">
            <SharePreview share={props.share} previewSrc={props.previewSrc} />
            <Text tone="muted">{props.share.previewHost}</Text>
            <Text>{props.share.previewTitle}</Text>
        </Stack>
        <ShareTargets label={props.share.title} targets={targetsOf(props)} />
        <CopyField
            label={props.share.linkLabel}
            isLabelHidden
            value={props.url}
            copyLabel={props.labels.copy}
            copiedLabel={props.labels.copied}
            copyErrorLabel={props.labels.copyError}
        />
    </Stack>
)

/** The share trigger and its sheet: a drawer on a phone, a popover beside the button on a wide screen. */
export const ShareAction = (props: ShareActionProps) =>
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

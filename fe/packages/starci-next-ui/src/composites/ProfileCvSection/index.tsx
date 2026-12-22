import {
    CopyField,
    EmptyNotice,
    Link,
    Section,
    Stack,
    Switch,
    type ListRowData,
} from "@starci/grammar/common"
import { ExperienceGlyph } from "../../leaves/Icon"
import { CvLineDetail } from "./detail"
import { SlotView, type DataSlot, type SlotLabels } from "../SlotView"
import {
    CV_PLACEHOLDER,
    type CopiedLine,
    type ProfileCvLine,
    type ProfileCvLinkView,
    type ProfileHubLabels,
    type ProfileHubViews,
} from "./types"

export {
    CV_LINK_PLACEHOLDER,
    CV_PLACEHOLDER,
    DEVICES_PLACEHOLDER,
    FIGURES_PLACEHOLDER,
    IDENTITY_PLACEHOLDER,
    PLAN_PLACEHOLDER,
} from "./types"
export type {
    CopiedLine,
    ProfileCvLine,
    ProfileCvLinkView,
    ProfileCvView,
    ProfileDeviceView,
    ProfileFigure,
    ProfileFiguresView,
    ProfileHubLabels,
    ProfileHubViews,
    ProfileIdentityView,
    ProfilePlanView,
} from "./types"

/** Actions handled by {@link ProfileCvSection}. */
export interface ProfileCvHandlers {
    readonly setPublic: (isPublic: boolean) => void
    readonly toggleLine: (itemId: string) => void
    readonly copyLink: (itemId: string, url: string) => void
    readonly retry: () => void
}

/** Props for {@link ProfileCvSection}. */
interface ProfileCvSectionProps {
    readonly labels: ProfileHubLabels
    readonly slotLabels: SlotLabels
    readonly views: ProfileHubViews
    readonly isCvLinkBusy: boolean
    readonly copied: CopiedLine | undefined
    readonly on: ProfileCvHandlers
}

interface CvLinkBlockProps {
    readonly labels: ProfileHubLabels
    readonly on: ProfileCvHandlers
    readonly isCvLinkBusy: boolean
    readonly link: ProfileCvLinkView
    readonly isLoading: boolean
}

const settledOf = <T,>(slot: DataSlot<T>): T | undefined => ("items" in slot ? slot.items : undefined)

const lineStateOf = (line: ProfileCvLine, labels: ProfileHubLabels): string => {
    if (line.lineState === "saving") return labels.lineSaving
    return line.isPublic ? labels.lineShown : labels.lineHidden
}

const copyLabelOf = (line: ProfileCvLine, props: ProfileCvSectionProps): string => {
    if (props.copied?.itemId !== line.itemId) return props.labels.lineCopy
    return props.copied.isDone ? props.labels.lineCopied : props.labels.cvLinkCopyError
}

/** One signed line: what it rests on, whether it shows on the public CV, and the link that proves it. */
const cvRowOf = (line: ProfileCvLine, props: ProfileCvSectionProps): ListRowData => ({
    id: line.itemId,
    title: line.line,
    description: [line.part, lineStateOf(line, props.labels)].filter(Boolean).join(" · "),
    detail: <CvLineDetail line={line} failedLabel={props.labels.lineFailed} />,
    control: (
        <Switch
            kind="compact"
            label={props.labels.lineShown}
            isLabelHidden
            isSelected={line.isPublic}
            isDisabled={line.lineState === "saving"}
            onSelectedChange={() => props.on.toggleLine(line.itemId)}
        />
    ),
    action: {
        label: copyLabelOf(line, props),
        variant: "border",
        press: () => props.on.copyLink(line.itemId, line.url),
    },
    actionPlacement: "foot",
})

const CvLinkBlock = (props: CvLinkBlockProps) => (
    <Stack gap="inline">
        <CopyField
            label={props.labels.cvLinkLabel}
            isLabelHidden
            value={props.link.url}
            copyLabel={props.labels.cvLinkCopy}
            copiedLabel={props.labels.cvLinkCopied}
            copyErrorLabel={props.labels.cvLinkCopyError}
            isLoading={props.isLoading}
        />
        <Switch
            kind="compact"
            label={props.labels.cvLinkSwitch}
            description={props.labels.cvLinkSwitchHint}
            isSelected={props.link.isPublic}
            isDisabled={props.isCvLinkBusy}
            onSelectedChange={props.on.setPublic}
            isLoading={props.isLoading}
        />
    </Stack>
)

/** Renders the verified CV lines section and combined public CV link block. */
export const ProfileCvSection = (props: ProfileCvSectionProps) => {
    const link = settledOf(props.views.cvLink)
    const hasLink = link !== undefined && link.verifiedCount > 0
    const headerAction = hasLink
        ? {
              action: (
                  <Link variant="head" href={link.url}>
                      {props.labels.cvLinkOpen}
                  </Link>
              ),
          }
        : {}
    return (
        <SlotView
            slot={props.views.cv}
            placeholder={CV_PLACEHOLDER}
            labels={props.slotLabels}
            onRetry={props.on.retry}
            render={(cv, isLoading) =>
                cv.lines.length === 0 ? (
                    <Section
                        title={props.labels.cvTitle}
                        headingLevel={2}
                        count={0}
                        caption={cv.caption}
                        isLoading={isLoading}
                    >
                        <EmptyNotice
                            media={{ icon: ExperienceGlyph }}
                            message={props.labels.cvEmptyTitle}
                            description={props.labels.cvEmpty}
                            frame="frameless"
                            actionLabel={props.labels.cvEmptyAction}
                            actionHref={props.labels.cvEmptyHref}
                            actionEndArrow
                        />
                    </Section>
                ) : (
                    <Stack gap="section">
                        <Section
                            title={props.labels.cvTitle}
                            headingLevel={2}
                            count={cv.lines.length}
                            caption={cv.caption}
                            isLoading={isLoading}
                            {...headerAction}
                        >
                            {hasLink ? (
                                <CvLinkBlock
                                    labels={props.labels}
                                    on={props.on}
                                    isCvLinkBusy={props.isCvLinkBusy}
                                    link={link}
                                    isLoading={isLoading}
                                />
                            ) : null}
                        </Section>
                        <Section
                            kind="list"
                            ariaLabel={props.labels.cvTitle}
                            isLoading={isLoading}
                            items={cv.lines.map((line) => cvRowOf(line, props))}
                            empty={null}
                        />
                    </Stack>
                )
            }
        />
    )
}

import {
    CopyField,
    EmptyNotice,
    Link,
    Section,
    Stack,
    Switch,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { SlotView, type DataSlot, type SlotLabels } from "../SlotView"
import {
    CV_PLACEHOLDER,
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
    readonly retry: () => void
}

/** Props for {@link ProfileCvSection}. */
interface ProfileCvSectionProps {
    readonly labels: ProfileHubLabels
    readonly slotLabels: SlotLabels
    readonly views: ProfileHubViews
    readonly isCvLinkBusy: boolean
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

const cvRowOf = (
    line: ProfileCvLine,
    labels: ProfileHubLabels,
    on: ProfileCvHandlers,
    isLoading: boolean,
): ListRowData => ({
    id: line.itemId,
    title: line.line,
    badges: [
        { label: labels.verified, tone: "success" },
        { label: line.part, tone: "neutral" },
    ],
    detail: (
        <Stack gap="row">
            <Text tone="muted" isLoading={isLoading}>
                {[line.signed, line.evidence].filter((part) => part !== "").join(" · ")}
            </Text>
            <CopyField
                label={labels.verifyLinkLabel}
                value={line.url}
                copyLabel={labels.cvLinkCopy}
                copiedLabel={labels.cvLinkCopied}
                copyErrorLabel={labels.cvLinkCopyError}
                isLoading={isLoading}
            />
            <Switch
                kind="compact"
                label={labels.lineShown}
                description={line.lineState === "saving" ? labels.lineSaving : labels.lineShownHint}
                {...(line.lineState === "failed" ? { errorMessage: labels.lineFailed } : {})}
                isSelected={line.isPublic}
                isDisabled={line.lineState === "saving"}
                onSelectedChange={() => on.toggleLine(line.itemId)}
                isLoading={isLoading}
            />
        </Stack>
    ),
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
                            items={cv.lines.map((line) => cvRowOf(line, props.labels, props.on, isLoading))}
                            empty={null}
                        />
                    </Stack>
                )
            }
        />
    )
}

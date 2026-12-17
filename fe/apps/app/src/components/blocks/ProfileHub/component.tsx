import {
    Alert,
    Avatar,
    Button,
    Cluster,
    Link,
    Page,
    Section,
    Stack,
    type Figure,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { DeviceGlyph, PathGlyph, PlanGlyph, SlotView } from "@starci-next/ui"
import {
    slotFrameOf,
    DEVICES_PLACEHOLDER,
    FIGURES_PLACEHOLDER,
    IDENTITY_PLACEHOLDER,
    PLAN_PLACEHOLDER,
    type DataSlot,
    type ProfileFigure,
    type ProfileHubLabels,
    type ProfileHubViews,
    type ProfileIdentityView,
    type SlotLabels,
} from "@/modules/types"
import { ProfileCvSection, type ProfileCvHandlers } from "./sections"

interface ProfileHubData {
    readonly labels: ProfileHubLabels
    readonly slotLabels: SlotLabels
    readonly views: ProfileHubViews
    readonly metaLine: string | undefined
    readonly isSaved: boolean
    readonly isCvLinkBusy: boolean
}

interface ProfileHubHandlers extends ProfileCvHandlers {
    readonly devicesCount: (count: number) => string
}

/** Props for {@link ProfileHubBase}. */
export type ProfileHubBaseProps = {
    readonly props: ProfileHubData
    readonly on: ProfileHubHandlers
}

interface PartProps {
    readonly labels: ProfileHubLabels
    readonly slotLabels: SlotLabels
    readonly onRetry: () => void
}

interface FiguresPartProps extends PartProps {
    readonly views: ProfileHubViews
}

interface GoalSectionProps extends PartProps {
    readonly slot: DataSlot<ProfileIdentityView>
}

interface AccountSectionProps extends PartProps {
    readonly views: ProfileHubViews
    readonly devicesCount: (count: number) => string
}

const headerOf = (
    labels: ProfileHubLabels,
    metaLine: string | undefined,
    identity: ProfileIdentityView | undefined,
): PageHeaderContent => ({
    title: identity?.shownName ?? labels.title,
    titleScale: "standard",
    breadcrumbs: "root",
    ...(identity === undefined
        ? {}
        : {
              mark: (
                  <Avatar
                      name={identity.avatarName}
                      size="md"
                      {...(identity.avatarUrl === null ? {} : { src: identity.avatarUrl })}
                  />
              ),
          }),
    ...(metaLine === undefined && identity === undefined ? {} : { meta: metaLine ?? identity?.email }),
    actions: (
        <Button variant="border" href={labels.editHref}>
            {labels.edit}
        </Button>
    ),
})

const figureOf = (figure: ProfileFigure): Figure => ({
    id: figure.id,
    term: figure.term,
    value: figure.value,
    ...(figure.unit === undefined ? {} : { unit: figure.unit }),
    ...(figure.href === undefined ? {} : { href: figure.href }),
})

const devicesDescriptionOf = (
    count: number,
    isOnline: boolean | undefined,
    labels: ProfileHubLabels,
    formatCount: (count: number) => string,
): string => {
    if (isOnline === undefined) return labels.devicesEmpty
    const status = isOnline ? labels.online : labels.offline
    return `${formatCount(count)} · ${status}`
}

const FiguresPart = (props: FiguresPartProps) => (
    <SlotView
        slot={props.views.figures}
        placeholder={FIGURES_PLACEHOLDER}
        labels={props.slotLabels}
        forbidden="hide"
        onRetry={props.onRetry}
        render={(view, isLoading) => (
            <Stack gap="section">
                <Section
                    kind="figures"
                    ariaLabel={props.labels.figuresLabel}
                    isLoading={isLoading}
                    items={view.figures.map((figure) => figureOf(figure))}
                />
                <Cluster gap="inline" align="center" wrap>
                    <Link variant="head" href={props.labels.progressHref}>
                        {props.labels.progressLink}
                    </Link>
                    {view.hasExperience ? null : (
                        <Link variant="head" href={props.labels.experienceHref}>
                            {props.labels.experienceLink}
                        </Link>
                    )}
                </Cluster>
            </Stack>
        )}
    />
)

const GoalSection = (props: GoalSectionProps) => (
    <SlotView
        slot={props.slot}
        placeholder={IDENTITY_PLACEHOLDER}
        labels={props.slotLabels}
        onRetry={props.onRetry}
        render={(identity, isLoading) => (
            <Section
                kind="list"
                title={props.labels.goalTitle}
                headingLevel={2}
                isLoading={isLoading}
                items={[
                    {
                        id: "goal",
                        title: identity.goalTitle ?? props.labels.goalNone,
                        description: props.labels.goalDescription,
                        leading: { icon: PathGlyph },
                        action: {
                            label: identity.goalTitle === null ? props.labels.goalChoose : props.labels.goalChange,
                            href: props.labels.goalHref,
                        },
                        actionPlacement: "end",
                    },
                ]}
                empty={null}
            />
        )}
    />
)

const AccountSection = (props: AccountSectionProps) => (
    <SlotView
        slot={props.views.devices}
        placeholder={DEVICES_PLACEHOLDER}
        labels={props.slotLabels}
        forbidden="hide"
        onRetry={props.onRetry}
        render={(devices, isDevicesLoading) => {
            const first = devices[0]
            return (
                <SlotView
                    slot={props.views.plan}
                    placeholder={PLAN_PLACEHOLDER}
                    labels={props.slotLabels}
                    forbidden="hide"
                    onRetry={props.onRetry}
                    render={(plan, isPlanLoading) => (
                        <Section
                            kind="list"
                            title={props.labels.accountTitle}
                            headingLevel={2}
                            isLoading={isDevicesLoading || isPlanLoading}
                            items={[
                                {
                                    id: "devices",
                                    title: props.labels.devicesTitle,
                                    description: devicesDescriptionOf(
                                        devices.length,
                                        first?.isOnline,
                                        props.labels,
                                        props.devicesCount,
                                    ),
                                    leading: { icon: DeviceGlyph },
                                    action: { label: props.labels.devicesManage, href: props.labels.devicesHref },
                                    actionPlacement: "end",
                                },
                                {
                                    id: "plan",
                                    title: props.labels.planTitle,
                                    description: `${plan.status} · ${plan.note}`,
                                    leading: { icon: PlanGlyph },
                                    action: { label: props.labels.planManage, href: props.labels.planHref },
                                    actionPlacement: "end",
                                },
                            ]}
                            empty={null}
                        />
                    )}
                />
            )
        }}
    />
)

/** Draws the profile in one column: identity header, figures ribbon, verified CV lines, goal path, and account rows. */
export const ProfileHubBase = (props: ProfileHubBaseProps) => {
    const { labels, slotLabels, views } = props.props
    const part = { labels, slotLabels, onRetry: props.on.retry }
    const { isLoading, header } = slotFrameOf(views.identity, IDENTITY_PLACEHOLDER, {
        header: (identity) => headerOf(labels, props.props.metaLine, identity),
        headerFallback: headerOf(labels, props.props.metaLine, IDENTITY_PLACEHOLDER),
    })
    return (
        <Page header={header} isLoading={isLoading}>
            <SlotView
                slot={views.identity}
                placeholder={IDENTITY_PLACEHOLDER}
                labels={slotLabels}
                onRetry={props.on.retry}
                render={() => (
                    <Stack gap="region">
                        {props.props.isSaved ? (
                            <Alert tone="affirmative" title={labels.savedTitle} description={labels.savedText} />
                        ) : null}
                        <FiguresPart {...part} views={views} />
                        <ProfileCvSection
                            labels={labels}
                            slotLabels={slotLabels}
                            views={views}
                            isCvLinkBusy={props.props.isCvLinkBusy}
                            on={props.on}
                        />
                        <GoalSection {...part} slot={views.identity} />
                        <AccountSection {...part} views={views} devicesCount={props.on.devicesCount} />
                    </Stack>
                )}
            />
        </Page>
    )
}

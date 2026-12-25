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
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import {
    DeviceGlyph,
    PathGlyph,
    PlanGlyph,
    ProfileCvSection,
    SlotView,
    type CopiedLine,
    type ProfileCvHandlers,
} from "@starci-next/ui"
import {
    slotFrameOf,
    DEVICES_PLACEHOLDER,
    FIGURES_PLACEHOLDER,
    IDENTITY_PLACEHOLDER,
    PLAN_PLACEHOLDER,
    type DataSlot,
    type ProfileDeviceView,
    type ProfileFigure,
    type ProfileHubLabels,
    type ProfileHubViews,
    type ProfileIdentityView,
    type SlotLabels,
} from "@/modules/types"

interface ProfileHubData {
    readonly labels: ProfileHubLabels
    readonly slotLabels: SlotLabels
    readonly views: ProfileHubViews
    readonly metaLine: string | undefined
    readonly isSaved: boolean
    readonly isCvLinkBusy: boolean
    readonly copied: CopiedLine | undefined
}

interface ProfileHubHandlers extends ProfileCvHandlers {
    readonly devicesCount: (count: number) => string
    readonly devicesOnline: (count: number) => string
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

interface AccountSectionProps extends PartProps {
    readonly views: ProfileHubViews
    readonly devicesCount: (count: number) => string
    readonly devicesOnline: (count: number) => string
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
        <Button variant="border" href={labels.editHref} endArrow>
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

/** How many of the machines are online, true of all of them: every one, some of them by number, or none. */
const connectionOf = (onlineCount: number, count: number, props: AccountSectionProps): string => {
    if (onlineCount === 0) return props.labels.offline
    return onlineCount === count ? props.labels.online : props.devicesOnline(onlineCount)
}

const devicesDescriptionOf = (devices: ReadonlyArray<ProfileDeviceView>, props: AccountSectionProps): string =>
    devices.length === 0
        ? props.labels.devicesEmpty
        : [
              props.devicesCount(devices.length),
              connectionOf(devices.filter((device) => device.isOnline).length, devices.length, props),
          ].join(" · ")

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

/** A row whose read is still out, failed or settled: the value in words, or that it could not be read with its own retry. */
const rowOf = <T,>(
    slot: DataSlot<T>,
    placeholder: T,
    props: AccountSectionProps,
    row: (value: T) => ListRowData,
): ReadonlyArray<ListRowData> => {
    if ("isForbidden" in slot) return []
    if ("items" in slot) return [row(slot.items)]
    if ("isError" in slot) {
        const { id, title, leading } = row(placeholder)
        return [
            {
                id,
                title,
                ...(leading === undefined ? {} : { leading }),
                description: props.slotLabels.error,
                action: { label: props.slotLabels.retry, variant: "border", press: props.onRetry },
            },
        ]
    }
    return [row(placeholder)]
}

/** The values read often and changed elsewhere: the goal path, the paired devices and the plan, one row each. */
const AccountSection = (props: AccountSectionProps) => {
    const { labels, views } = props
    const goal = rowOf(views.identity, IDENTITY_PLACEHOLDER, props, (identity) => ({
        id: "goal",
        title: labels.goalTitle,
        description: identity.goalTitle ?? labels.goalNone,
        leading: { icon: PathGlyph },
        action: {
            label: identity.goalTitle === null ? labels.goalChoose : labels.goalChange,
            variant: "border",
            href: labels.goalHref,
            endArrow: true,
        },
    }))
    const devices = rowOf(views.devices, DEVICES_PLACEHOLDER, props, (list) => ({
        id: "devices",
        title: labels.devicesTitle,
        description: devicesDescriptionOf(list, props),
        leading: { icon: DeviceGlyph },
        action: { label: labels.devicesManage, variant: "border", href: labels.devicesHref, endArrow: true },
    }))
    const plan = rowOf(views.plan, PLAN_PLACEHOLDER, props, (value) => ({
        id: "plan",
        title: labels.planTitle,
        description: `${value.status} · ${value.note}`,
        leading: { icon: PlanGlyph },
        action: { label: labels.planManage, variant: "border", href: labels.planHref, endArrow: true },
    }))
    return (
        <Section
            kind="list"
            title={labels.accountTitle}
            headingLevel={2}
            isLoading={"isLoading" in views.identity || "isLoading" in views.devices || "isLoading" in views.plan}
            items={[...goal, ...devices, ...plan]}
            empty={null}
        />
    )
}

/** Draws the profile in one column: identity header, figures ribbon, verified CV lines, goal path, and account rows. */
export const ProfileHubBase = (props: ProfileHubBaseProps) => {
    const { labels, slotLabels, views } = props.props
    const part = { labels, slotLabels, onRetry: props.on.retry }
    const { isLoading, header } = slotFrameOf(views.identity, IDENTITY_PLACEHOLDER, {
        header: (identity) => headerOf(labels, props.props.metaLine, identity),
        headerFallback: headerOf(labels, props.props.metaLine, IDENTITY_PLACEHOLDER),
    })
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            <SlotView
                scope="page"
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
                            copied={props.props.copied}
                            on={props.on}
                        />
                        <AccountSection
                            {...part}
                            views={views}
                            devicesCount={props.on.devicesCount}
                            devicesOnline={props.on.devicesOnline}
                        />
                    </Stack>
                )}
            />
        </Page>
    )
}

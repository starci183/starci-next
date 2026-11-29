import { Skeleton } from "@heroui/react"
import {
    Alert,
    Avatar,
    Button,
    Cluster,
    CopyField,
    EmptyNotice,
    Grid,
    Link,
    Page,
    Section,
    Stack,
    Switch,
    Text,
    type Figure,
    type ListRowData,
} from "@starci/grammar/common"
import { DeviceGlyph, PathGlyph, PlanGlyph, SlotView } from "@starci-next/ui"
import {
    CV_PLACEHOLDER,
    DEVICES_PLACEHOLDER,
    FIGURES_PLACEHOLDER,
    IDENTITY_PLACEHOLDER,
    PLAN_PLACEHOLDER,
    type DataSlot,
    type ProfileCvLine,
    type ProfileCvLinkView,
    type ProfileFigure,
    type ProfileHubLabels,
    type ProfileHubViews,
    type ProfileIdentityView,
    type SlotLabels,
} from "@/modules/types"

/** Props for {@link ProfileHubBase}. */
export type ProfileHubBaseProps = {
    readonly props: {
        readonly labels: ProfileHubLabels
        readonly slotLabels: SlotLabels
        readonly views: ProfileHubViews
        /** The line under the learner's name: the email, the kind of learner and the plan; undefined until the reads settle. */
        readonly metaLine: string | undefined
        readonly isSaved: boolean
        readonly isCvLinkBusy: boolean
        /** The words of a count of machines, from the catalog. */
        readonly devicesCount: (count: number) => string
    }
    readonly on: {
        readonly setPublic: (isPublic: boolean) => void
        readonly toggleLine: (itemId: string) => void
        readonly retry: () => void
    }
}

/** What one part is drawn from: the words, the slot labels and how to read again. */
type PartProps = Pick<ProfileHubBaseProps["props"], "labels" | "slotLabels"> & { readonly onRetry: () => void }

/** The settled value of a slot, or undefined while it loads, failed, is hidden or is empty. */
const settledOf = <T,>(slot: DataSlot<T>): T | undefined => ("items" in slot ? slot.items : undefined)

/**
 * The page header as data: the learner's round avatar as the identity mark, the learner's name as the title (the fixed page title
 * when the identity read failed), the email, the kind of learner and the plan as the meta line, and the one command to edit the profile
 * in the default look (the page has no filled action). While the first read loads the header draws the placeholder as geometry (`Page isLoading`).
 */
const headerOf = (props: ProfileHubBaseProps["props"], identity: ProfileIdentityView | undefined) => ({
    title: identity?.shownName ?? props.labels.title,
    titleScale: "standard" as const,
    breadcrumbs: "root" as const,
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
    // The meta line waits for the reads it states; until then the email alone, and nothing when even the identity did not load.
    ...(props.metaLine === undefined && identity === undefined ? {} : { meta: props.metaLine ?? identity?.email }),
    actions: (
        <Button variant="border" href={props.labels.editHref}>
            {props.labels.edit}
        </Button>
    ),
})

/** One figure of the ribbon in Grammar's shape: the unit follows the value, and a figure with a page opens it as a whole cell. */
const figureOf = (figure: ProfileFigure): Figure => ({
    id: figure.id,
    term: figure.term,
    value: figure.value,
    ...(figure.unit === undefined ? {} : { unit: figure.unit }),
    ...(figure.href === undefined ? {} : { href: figure.href }),
})

/**
 * The ribbon of the learner's stored counts across the page width (concepts proved, Accepted problems, the day streak, verified experience
 * against the jobs threshold, which opens Experience), then the quiet way to Progress. When the verified count did not load, the way to
 * Experience stands beside it instead, so Experience stays one press away.
 */
const FiguresPart = (props: PartProps & Pick<ProfileHubBaseProps["props"], "views">) => (
    <SlotView
        slot={props.views.figures}
        placeholder={FIGURES_PLACEHOLDER}
        labels={props.slotLabels}
        forbidden="hide"
        onRetry={props.onRetry}
        render={(view, isLoading) => (
            // The ribbon keeps a section step above its links, wider than the row step inside the ribbon (the proximity law).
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

/**
 * The row of one verified CV line: the line and its badges, then under it who signed it and on what proof (wrapping, never cut), the
 * verification link in full with its copy command, and the switch that puts the line on the public CV, which says while it saves and
 * when it failed.
 */
const cvRowOf = (
    line: ProfileCvLine,
    labels: ProfileHubLabels,
    on: ProfileHubBaseProps["on"],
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

/** What the CV link block is drawn from: the words, the settled link, whether its switch is saving and how it changes. */
type CvLinkBlockProps = Pick<PartProps, "labels"> &
    Pick<ProfileHubBaseProps, "on"> &
    Pick<ProfileHubBaseProps["props"], "isCvLinkBusy"> & {
        readonly link: ProfileCvLinkView
        readonly isLoading: boolean
    }

/** The combined CV link once there is a verified line: its full address with the copy command, and the switch that makes it public. */
const CvLinkBlock = (props: CvLinkBlockProps) => (
    <Stack gap="row">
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

/** What the CV section is drawn from: its two reads (the lines and the combined link) and the commands of both. */
type CvSectionProps = PartProps &
    Pick<ProfileHubBaseProps, "on"> &
    Pick<ProfileHubBaseProps["props"], "views" | "isCvLinkBusy">

/**
 * The verified CV lines under one head with their count; the caption says how many lines a job referral needs and that the CV link
 * appears here with the first line. With a verified line, the head's one navigation opens the public CV, the combined link (copy and
 * public switch) leads the body and the lines follow; with none, the way to the first line. A failed read keeps the section's heading
 * with the failure and its retry under it, so the learner sees which part did not load.
 */
const CvSection = (props: CvSectionProps) => {
    // The link comes from its own read: until it settles (or when it failed) the section simply has no head link and no link block.
    const link = settledOf(props.views.cvLink)
    const hasLink = link !== undefined && link.verifiedCount > 0
    return "isError" in props.views.cv ? (
        <Section title={props.labels.cvTitle} headingLevel={2}>
            <Stack gap="inline" align="start">
                <Text tone="muted">{props.slotLabels.error}</Text>
                <Button variant="border" onPress={props.onRetry}>
                    {props.slotLabels.retry}
                </Button>
            </Stack>
        </Section>
    ) : (
        <SlotView
            slot={props.views.cv}
            placeholder={CV_PLACEHOLDER}
            labels={props.slotLabels}
            onRetry={props.onRetry}
            render={(cv, isLoading) => (
                <Section
                    title={props.labels.cvTitle}
                    headingLevel={2}
                    count={cv.lines.length}
                    caption={cv.caption}
                    isLoading={isLoading}
                    {...(hasLink
                        ? {
                              action: (
                                  <Link variant="head" href={link.url}>
                                      {props.labels.cvLinkOpen}
                                  </Link>
                              ),
                          }
                        : {})}
                >
                    {cv.lines.length === 0 ? (
                        <EmptyNotice
                            message={props.labels.cvEmptyTitle}
                            description={props.labels.cvEmpty}
                            frame="frameless"
                            actionLabel={props.labels.cvEmptyAction}
                            actionHref={props.labels.cvEmptyHref}
                            actionEndArrow
                        />
                    ) : (
                        // The section sets its children one row step apart: the link block, then the lines.
                        <>
                            {hasLink ? (
                                <CvLinkBlock
                                    labels={props.labels}
                                    on={props.on}
                                    isCvLinkBusy={props.isCvLinkBusy}
                                    link={link}
                                    isLoading={isLoading}
                                />
                            ) : null}
                            <Section
                                kind="list"
                                ariaLabel={props.labels.cvTitle}
                                isLoading={isLoading}
                                items={cv.lines.map((line) => cvRowOf(line, props.labels, props.on, isLoading))}
                                empty={null}
                            />
                        </>
                    )}
                </Section>
            )}
        />
    )
}

/** What the goal row is drawn from: the identity read, which carries the chosen path. */
type GoalSectionProps = PartProps & { readonly slot: DataSlot<ProfileIdentityView> }

/**
 * The goal path as one row: the path icon, the chosen path (or the words for none chosen yet), one line on what it is for, and the row's own
 * command to choose or change it, in the row's default command look.
 */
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

/** The account: the machines paired and the plan, as two rows each led by its icon and ended by its command. */
const AccountSection = (props: PartProps & Pick<ProfileHubBaseProps["props"], "views" | "devicesCount">) => (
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
                                    description:
                                        first === undefined
                                            ? props.labels.devicesEmpty
                                            : `${props.devicesCount(devices.length)} · ${first.isOnline ? props.labels.online : props.labels.offline}`,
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

/** How many bars a skeleton part draws: lines of a block, or rows of a list. */
type SkeletonCount = { readonly count: number }

/** A bar for the title of a section, then the lines its body will take. */
const SkeletonBlock = (props: SkeletonCount) => (
    <Stack gap="row">
        <Skeleton className="h-5 w-40 rounded-md" />
        {Array.from({ length: props.count }, (_, index) => (
            <Skeleton key={index} className="h-4 w-2/3 rounded-md" />
        ))}
    </Stack>
)

/** A bar for the title of a list, then rows of a round mark and two lines each, as the ready list lays them out. */
const SkeletonList = (props: SkeletonCount) => (
    <Stack gap="section">
        <Skeleton className="h-5 w-40 rounded-md" />
        {Array.from({ length: props.count }, (_, index) => (
            <Cluster key={index} gap="inline" align="center" wrap={false}>
                <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                <Stack gap="identity">
                    <Skeleton className="h-4 w-48 rounded-md" />
                    <Skeleton className="h-3 w-64 rounded-md" />
                </Stack>
            </Cluster>
        ))}
    </Stack>
)

/** The ribbon while it loads: four cells of a term bar over a value bar, then the bar of the way to Progress. */
const SkeletonFigures = () => (
    <Stack gap="row">
        <Grid kind="cards" columns={4} gap="inline" size="tile">
            {Array.from({ length: 4 }, (_, index) => (
                <Stack key={index} gap="row">
                    <Skeleton className="h-3 w-24 rounded-md" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                </Stack>
            ))}
        </Grid>
        <Skeleton className="h-4 w-28 rounded-md" />
    </Stack>
)

/**
 * The profile while its first reads load: no section title, label or placeholder word, only the geometry of the one column (the
 * ribbon of four figures, the CV section, the goal row, the two account rows) as Skeleton bars.
 */
const ProfileSkeleton = () => (
    <Stack gap="region">
        <SkeletonFigures />
        <SkeletonBlock count={3} />
        <SkeletonList count={1} />
        <SkeletonList count={2} />
    </Stack>
)

/**
 * Draws the profile in one column, like the Harness hub: the header names the learner (avatar, name, email · kind · plan) with the one
 * command to edit; then the ribbon of stored counts with the way to Progress, the verified CV lines with the combined CV link, the goal
 * path, and the account rows. Every part reads on its own, so one that fails says so without hiding the others.
 */
export const ProfileHubBase = (props: ProfileHubBaseProps) => {
    const { labels, slotLabels, views } = props.props
    const part = { labels, slotLabels, onRetry: props.on.retry }
    // While the first reads load the page is one skeleton and the header draws the placeholder identity as geometry.
    const isFirstLoad = "isLoading" in views.identity
    const identity = isFirstLoad ? IDENTITY_PLACEHOLDER : settledOf(views.identity)
    return (
        <Page header={headerOf(props.props, identity)} isLoading={isFirstLoad}>
            {isFirstLoad ? (
                <ProfileSkeleton />
            ) : (
                <Stack gap="region">
                    {props.props.isSaved ? (
                        <Alert tone="affirmative" title={labels.savedTitle} description={labels.savedText} />
                    ) : null}
                    <FiguresPart {...part} views={views} />
                    <CvSection {...part} views={views} isCvLinkBusy={props.props.isCvLinkBusy} on={props.on} />
                    <GoalSection {...part} slot={views.identity} />
                    <AccountSection {...part} views={views} devicesCount={props.props.devicesCount} />
                </Stack>
            )}
        </Page>
    )
}

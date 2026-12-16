import { Button, Dialog, Page, Pane, PaneGrid, PaneSection, Text } from "@starci/grammar/common"
import {
    HubExperience,
    HubNextCard,
    HubPathCard,
    HubShardGrid,
    HubStreakCard,
    HubTodayCard,
    SlotView,
    type HubExperienceView,
    type HubGoalEditorLabels,
    type HubGoalEditorState,
    type HubNextLabels,
    type HubNextView,
    type HubPartView,
    type HubPartsLabels,
    type HubPathLabels,
    type HubPathView,
    type HubStreakLabels,
    type HubStreakView,
    type HubTodayRow,
} from "@starci-next/ui"
import type { DataSlot, SlotLabels } from "@/modules/types"

/** Blank text of the width the skeleton needs: non-breaking spaces carry no readable word into the page or the accessibility tree. */
const blank = (width: number): string => " ".repeat(width)

/** Verified and pending experience counts on the learn hub. */
export interface HubExperienceCounts {
    readonly verified: number
    readonly pending: number
}

/** The hub as it is drawn, every word resolved. */
export type HubScreenView = {
    /** The page subtitle, counting the learning parts the read carries. */
    readonly subtitle: string
    /** The first thing left today, or undefined when today is done. */
    readonly next: HubNextView | undefined
    /** The caption of the today list: how many things are left to keep the streak. */
    readonly todayTitle: string
    /** The things left today after the next one. */
    readonly today: ReadonlyArray<HubTodayRow>
    /** Every learning part in the hub's order. */
    readonly parts: ReadonlyArray<HubPartView>
    readonly path: HubPathView | undefined
    readonly streak: HubStreakView
    /** The verified and pending experience counts. */
    readonly experience: HubExperienceCounts
}

/** The five learning parts the placeholder draws, so the skeleton keeps the settled grid's geometry. */
const PLACEHOLDER_SHARDS = ["essentials", "review", "practice", "projects", "incidents"] as const

/** The fake hub with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const HUB_PLACEHOLDER: HubScreenView = {
    subtitle: blank(24),
    next: { title: blank(20), shard: "essentials", caption: blank(14), href: "/" },
    todayTitle: blank(16),
    today: [1, 2].map((index) => ({
        id: `p-${index}`,
        title: blank(12),
        shard: "essentials",
        part: blank(6),
        href: "/",
    })),
    parts: PLACEHOLDER_SHARDS.map((shard) => ({
        id: shard,
        shard,
        label: blank(8),
        progressLabel: blank(14),
        isCountedToday: false,
        isUnavailable: false,
    })),
    path: undefined,
    streak: {
        currentFigure: "0",
        currentUnit: blank(10),
        line: blank(20),
        weekDone: 0,
        weekGoal: 4,
        weekLabel: blank(6),
        days: [1, 2, 3, 4, 5, 6, 7].map((index) => ({
            id: `d-${index}`,
            label: "xx",
            state: "missed" as const,
            title: "xx",
        })),
    },
    experience: { verified: 0, pending: 0 },
}

/** Copy for the guide dialog opened from the page header. */
export interface HubGuideLabels {
    readonly trigger: string
    readonly title: string
    readonly description: string
    readonly close: string
}

/** Copy for a signed-out reader's notice. */
export interface HubSignedOutLabels {
    readonly title: string
    readonly body: string
    readonly action: string
}

/** The fixed words of the hub. */
export type HubLabels = {
    readonly pageTitle: string
    readonly path: HubPathLabels
    readonly next: HubNextLabels
    readonly todayLabel: string
    readonly todayEmpty: string
    readonly parts: HubPartsLabels
    readonly streak: HubStreakLabels
    readonly goal: HubGoalEditorLabels
    readonly experience: Omit<HubExperienceView, "verified" | "pending">
    readonly guide: HubGuideLabels
    readonly signedOut: HubSignedOutLabels
}

/** Where the hub sends the learner. */
export type HubLinks = {
    readonly chooseHref: string
    readonly continueHref: string
    readonly signInHref: string
}

/** Resolved view data for {@link LearnHubBase}. */
export interface LearnHubData {
    readonly slot: DataSlot<HubScreenView>
    readonly placeholder: HubScreenView
    readonly slotLabels: SlotLabels
    readonly labels: HubLabels
    readonly links: HubLinks
    readonly goal: HubGoalEditorState
    readonly isGuideOpen: boolean
}

/** Actions handled by {@link LearnHubBase}. */
export interface LearnHubHandlers {
    readonly retry: () => void
    readonly goalOpenChange: (isOpen: boolean) => void
    readonly goalChoose: (value: string) => void
    readonly goalSave: () => void
    readonly guideOpenChange: (isOpen: boolean) => void
}

/** Props for {@link LearnHubBase}. */
export type LearnHubBaseProps = {
    readonly props: LearnHubData
    readonly on: LearnHubHandlers
}

/** What the guide dialog is given. */
type GuideProps = {
    readonly labels: HubLabels["guide"]
    readonly isOpen: boolean
    readonly onOpenChange: (isOpen: boolean) => void
}

/** The guide of the home page: a command in the page header that opens a short explanation. */
const Guide = (props: GuideProps) => (
    <Dialog
        isOpen={props.isOpen}
        onOpenChange={props.onOpenChange}
        title={props.labels.title}
        closeLabel={props.labels.close}
        trigger={<Button variant="border">{props.labels.trigger}</Button>}
    >
        <Text>{props.labels.description}</Text>
    </Dialog>
)

/** The sign-in command shown to a reader who is not signed in. */
const SignInAction = (props: Pick<LearnHubBaseProps["props"], "labels" | "links">) => (
    <Button variant="primary" href={props.links.signInHref}>
        {props.labels.signedOut.action}
    </Button>
)

/** What the main column is drawn from. */
type WellProps = {
    readonly view: HubScreenView
    readonly props: LearnHubBaseProps["props"]
}

/**
 * The main column, in the approved order: the next thing (the page's ONE primary action, or the "today done" line), the rest of
 * today as a list (hidden when nothing else is left), then the learning parts as one compact card each. The pane band sets the gap
 * between them and, while the first read loads, draws each of them in its loading structure from the placeholder.
 */
const HubWell = (props: WellProps) => (
    <>
        <HubNextCard view={props.view.next} labels={props.props.labels.next} />
        {props.view.today.length === 0 ? null : (
            <HubTodayCard
                label={props.props.labels.todayLabel}
                summary={props.view.todayTitle}
                rows={props.view.today}
                emptyLabel={props.props.labels.todayEmpty}
            />
        )}
        <HubShardGrid parts={props.view.parts} labels={props.props.labels.parts} />
    </>
)

/** What the aside is drawn from. */
type RailProps = {
    readonly view: HubScreenView
    readonly props: LearnHubBaseProps["props"]
    readonly on: LearnHubBaseProps["on"]
}

/** The aside: the streak as ONE card with the week goal inside it, the small path card, then the experience card (the band sets the gap). */
const HubRail = (props: RailProps) => (
    <>
        <HubStreakCard
            view={props.view.streak}
            labels={props.props.labels.streak}
            goalState={props.props.goal}
            goalLabels={props.props.labels.goal}
            onGoalOpenChange={props.on.goalOpenChange}
            onGoalChoose={props.on.goalChoose}
            onGoalSave={props.on.goalSave}
        />
        <HubPathCard
            view={props.view.path}
            labels={props.props.labels.path}
            chooseHref={props.props.links.chooseHref}
            continueHref={props.props.links.continueHref}
        />
        <HubExperience view={{ ...props.props.labels.experience, ...props.view.experience }} />
    </>
)

/**
 * Draws the learn hub the way the approved page is drawn (owner 2026-11-29): the header (title, the subtitle counting the real parts,
 * the guide), the main column with next, today and the learning parts, and the aside with the streak card, the path card and the
 * experience card. Data status (loading, empty, error with retry, signed out) belongs to the slot; while the first read loads, the
 * same tree is drawn from the placeholder and each pane band's loading flag turns every Grammar part into its skeleton.
 */
export const LearnHubBase = (props: LearnHubBaseProps) => {
    const own = props.props
    return (
        <SlotView<HubScreenView, string | undefined>
            slot={own.slot}
            placeholder={own.placeholder}
            labels={{ ...own.slotLabels, forbidden: own.labels.signedOut.title }}
            forbiddenDescription={own.labels.signedOut.body}
            forbiddenAction={<SignInAction labels={own.labels} links={own.links} />}
            onRetry={props.on.retry}
            header={(view) => view.subtitle}
            headerFallback={undefined}
            aside={(view, isLoading) => (
                <PaneSection gap="section" isLoading={isLoading}>
                    <HubRail view={view} props={own} on={props.on} />
                </PaneSection>
            )}
            frame={({ header, aside, body, isLoading }) => (
                <Page
                    chrome="panes"
                    layout="workspace"
                    header={{
                        breadcrumbs: "root",
                        title: own.labels.pageTitle,
                        ...(header === undefined ? {} : { description: header }),
                        actions: (
                            <Guide
                                labels={own.labels.guide}
                                isOpen={own.isGuideOpen}
                                onOpenChange={props.on.guideOpenChange}
                            />
                        ),
                    }}
                >
                    <PaneGrid
                        label={own.labels.pageTitle}
                        areas={{ base: ["main", "aside"], wide: ["main aside"] }}
                        columns={{ base: ["fill"], wide: ["fill", "standard"] }}
                        rows={{ base: ["fill", "auto"], wide: ["fill"] }}
                    >
                        <Pane area="main" scroll label={own.labels.pageTitle} content="cards">
                            <PaneSection gap="section" isLoading={isLoading}>
                                {body}
                            </PaneSection>
                        </Pane>
                        <Pane area="aside" scroll label={own.labels.streak.title} content="cards">
                            {aside}
                        </Pane>
                    </PaneGrid>
                </Page>
            )}
            render={(view) => <HubWell view={view} props={own} />}
        />
    )
}

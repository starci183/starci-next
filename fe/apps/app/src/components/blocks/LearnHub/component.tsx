import { Button, Dialog, Page, Stack, Text } from "@starci/grammar/common"
import {
    HubGoalEditor,
    HubPathCard,
    HubShardGrid,
    HubStreakCard,
    HubStreakDays,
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
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

/** Blank text of the width the skeleton needs: non-breaking spaces carry no readable word into the page or the accessibility tree. */
const blank = (width: number): string => " ".repeat(width)

/** The verified experience count and the line about what still waits. */
export interface HubExperienceCounts {
    readonly verified: number
    readonly pendingLine: string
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
        goalLine: blank(14),
        daysLine: blank(14),
        days: [1, 2, 3, 4, 5, 6, 7].map((index) => ({
            id: `d-${index}`,
            label: "xx",
            state: "missed" as const,
            title: "xx",
        })),
    },
    experience: { verified: 0, pendingLine: blank(10) },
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
    readonly parts: HubPartsLabels
    readonly streak: HubStreakLabels
    readonly goal: HubGoalEditorLabels
    readonly experience: Omit<HubExperienceView, "verified" | "pendingLine">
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

/** What the body of the page is drawn from. */
type BodyProps = {
    readonly view: HubScreenView
    readonly isLoading: boolean
    readonly props: LearnHubBaseProps["props"]
    readonly on: LearnHubBaseProps["on"]
}

/**
 * The page from top to bottom: today (the next thing with the page's ONE primary action, then the rest), the state at a glance,
 * the learning parts, the learner's two settings, and the last seven days folded under their answer. The goal editor is a dialog.
 */
const HubBody = (props: BodyProps) => {
    const { view, isLoading } = props
    const { labels, links, goal } = props.props
    return (
        <Stack gap="region">
            <HubTodayCard
                label={labels.todayLabel}
                summary={view.todayTitle}
                next={view.next}
                rows={view.today}
                labels={labels.next}
                isLoading={isLoading}
            />
            <HubStreakCard
                view={view.streak}
                labels={labels.streak}
                experience={{ ...labels.experience, ...view.experience }}
                isLoading={isLoading}
            />
            <HubShardGrid parts={view.parts} labels={labels.parts} onRetry={props.on.retry} isLoading={isLoading} />
            <HubPathCard
                view={view.path}
                labels={labels.path}
                goalLine={view.streak.goalLine}
                chooseHref={links.chooseHref}
                continueHref={links.continueHref}
                onGoalChange={() => props.on.goalOpenChange(true)}
                isLoading={isLoading}
            />
            <HubStreakDays view={view.streak} labels={labels.streak} isLoading={isLoading} />
            <HubGoalEditor
                state={goal}
                labels={labels.goal}
                onOpenChange={props.on.goalOpenChange}
                onChoose={props.on.goalChoose}
                onSave={props.on.goalSave}
            />
        </Stack>
    )
}

/**
 * Draws the learn hub as one column: the header (title, the subtitle counting the real parts, the guide) and the body. Data status
 * (loading, empty, error with retry, signed out) belongs to the slot; while the first read loads, the same tree is drawn from the
 * placeholder with every Grammar part told to draw its skeleton.
 */
export const LearnHubBase = (props: LearnHubBaseProps) => {
    const own = props.props
    const { isLoading, header } = slotFrameOf(own.slot, own.placeholder, {
        header: (view: HubScreenView) => view.subtitle,
        headerFallback: undefined,
    })
    return (
        <Page
            measure="reading"
            isLoading={isLoading}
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
            <SlotView<HubScreenView>
                scope="page"
                slot={own.slot}
                placeholder={own.placeholder}
                labels={{ ...own.slotLabels, forbidden: own.labels.signedOut.title }}
                forbiddenDescription={own.labels.signedOut.body}
                forbiddenAction={{ label: own.labels.signedOut.action, href: own.links.signInHref }}
                onRetry={props.on.retry}
                render={(view, loading) => (
                    <HubBody view={view} isLoading={loading} props={own} on={props.on} />
                )}
            />
        </Page>
    )
}

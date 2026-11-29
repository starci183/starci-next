import { Cluster, Meter, Stack, StatusDot, SurfaceCard, Text } from "@starci/grammar/common"
import { HubGoalEditor, type HubGoalEditorLabels, type HubGoalEditorState } from "../HubGoalEditor"

/** One of the seven days of the strip. */
export type HubDayView = {
    readonly id: string
    readonly label: string
    /** Counted toward the streak, covered by a freeze, today still open, or missed. */
    readonly state: "counted" | "freeze" | "today" | "missed"
    /** The spoken name of the state. */
    readonly title: string
}

/** The streak, every word resolved. */
export type HubStreakView = {
    /** The run as a figure and its unit (a figure, then "days in a row"). */
    readonly currentFigure: string
    readonly currentUnit: string
    /** The one 12 muted line: the best run and the freezes left. */
    readonly line: string
    /** The days studied this week and the weekly goal, as stored. */
    readonly weekDone: number
    readonly weekGoal: number
    /** The week in words ("3/4 days"). */
    readonly weekLabel: string
    readonly days: ReadonlyArray<HubDayView>
}

/** The fixed words of the streak card. */
export type HubStreakLabels = {
    /** The card's name ("Study streak"). */
    readonly title: string
    /** The name of the week meter ("This week"). */
    readonly weekTitle: string
    /** The accessible name of the seven-day strip. */
    readonly dayStripLabel: string
}

/** The tone a day dot takes. */
type DotTone = "accent" | "warning" | "neutral"

/** Counted days are accent, a freeze warns, every other day is neutral. */
const TONES: Readonly<Record<HubDayView["state"], DotTone>> = {
    counted: "accent",
    freeze: "warning",
    today: "neutral",
    missed: "neutral",
}

/** What one day of the strip needs. */
type DayProps = { readonly day: HubDayView }

/** One day of the strip: its weekday and Grammar's status dot. */
const Day = (props: DayProps) => (
    <Stack gap="identity" align="center">
        <Text role="caption">{props.day.label}</Text>
        <StatusDot
            tone={TONES[props.day.state]}
            size="lg"
            aria-label={props.day.title}
            echo={props.day.state === "today"}
        />
    </Stack>
)

/** What the streak card is given. */
type HubStreakCardProps = {
    readonly view: HubStreakView
    readonly labels: HubStreakLabels
    readonly goalState: HubGoalEditorState
    readonly goalLabels: HubGoalEditorLabels
    readonly onGoalOpenChange: (isOpen: boolean) => void
    readonly onGoalChoose: (value: string) => void
    readonly onGoalSave: () => void
    readonly isLoading?: boolean
}

/**
 * The streak as ONE card of the aside: the current run as a figure with its unit, the best run and the freezes left, the seven-day
 * strip, then (a section step below, inside the same card) the week: its meter of days done over the goal with the words "3/4 days", and the
 * secondary command that opens the weekly-goal editor.
 */
export const HubStreakCard = (props: HubStreakCardProps) => (
    <SurfaceCard label={props.labels.title} headingLevel={2} {...(props.isLoading === true ? { isLoading: true } : {})}>
        <Stack gap="section">
            <Stack gap="inline">
                <Cluster gap="identity" align="baseline">
                    <Text as="p" role="figure">
                        {props.view.currentFigure}
                    </Text>
                    <Text role="figure" tone="muted">
                        {props.view.currentUnit}
                    </Text>
                </Cluster>
                <Text role="caption">{props.view.line}</Text>
                <Cluster gap="identity" label={props.labels.dayStripLabel} justify="between">
                    {props.view.days.map((day) => (
                        <Day key={day.id} day={day} />
                    ))}
                </Cluster>
            </Stack>
            <Stack gap="inline">
                <Meter
                    label={props.labels.weekTitle}
                    value={Math.min(props.view.weekDone, props.view.weekGoal)}
                    maxValue={Math.max(props.view.weekGoal, 1)}
                    valueLabel={props.view.weekLabel}
                />
                <HubGoalEditor
                    state={props.goalState}
                    labels={props.goalLabels}
                    onOpenChange={props.onGoalOpenChange}
                    onChoose={props.onGoalChoose}
                    onSave={props.onGoalSave}
                />
            </Stack>
        </Stack>
    </SurfaceCard>
)

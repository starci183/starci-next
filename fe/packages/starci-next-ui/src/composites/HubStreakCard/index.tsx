import { Accordion, Cluster, Meter, Section, Stack, StatusDot, Text } from "@starci/grammar/common"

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
    /** The one muted line: this week against the goal, the best run and the freezes left. */
    readonly line: string
    /** The days studied this week and the weekly goal, as stored. */
    readonly weekDone: number
    readonly weekGoal: number
    /** The week in words ("3/4 days"). */
    readonly weekLabel: string
    /** The weekly goal in words, the value of its settings row. */
    readonly goalLine: string
    /** The answer of the closed seven-day row. */
    readonly daysLine: string
    readonly days: ReadonlyArray<HubDayView>
}

/** The fixed words of the streak. */
export type HubStreakLabels = {
    /** The name of the streak figure ("Study streak"). */
    readonly title: string
    /** The name of the week meter ("This week"). */
    readonly weekTitle: string
    /** The name of the figures strip. */
    readonly figuresLabel: string
    /** The name of the seven-day row and strip. */
    readonly dayStripLabel: string
}

/** The verified and awaiting experience counts and their words. */
export type HubExperienceView = {
    readonly verifiedLabel: string
    readonly verified: number
    /** The awaiting count in words ("2 waiting"). */
    readonly pendingLine: string
    readonly moreHref: string
}

/** What the figures are given. */
type HubStreakCardProps = {
    readonly view: HubStreakView
    readonly labels: HubStreakLabels
    readonly experience: HubExperienceView
    readonly isLoading?: boolean
}

/** The state of the learner at a glance: the run (with the week against its goal) and the verified experience, which leads to the full list. */
export const HubStreakCard = (props: HubStreakCardProps) => (
    <Section
        kind="figures"
        ariaLabel={props.labels.figuresLabel}
        {...(props.isLoading === true ? { isLoading: true } : {})}
        items={[
            {
                id: "streak",
                term: props.labels.title,
                value: props.view.currentFigure,
                unit: props.view.currentUnit,
                meta: props.view.line,
            },
            {
                id: "experience",
                term: props.experience.verifiedLabel,
                value: props.experience.verified,
                meta: props.experience.pendingLine,
                href: props.experience.moreHref,
            },
        ]}
    />
)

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

/** What the seven-day row is given. */
type HubStreakDaysProps = {
    readonly view: HubStreakView
    readonly labels: HubStreakLabels
    readonly isLoading?: boolean
}

/** The last seven days, folded under their answer: the days dot by dot and the week meter. */
export const HubStreakDays = (props: HubStreakDaysProps) => (
    <Section ariaLabel={props.labels.dayStripLabel} {...(props.isLoading === true ? { isLoading: true } : {})}>
        <Accordion
            label={props.labels.dayStripLabel}
            items={[
                {
                    id: "days",
                    title: props.labels.dayStripLabel,
                    summary: props.view.daysLine,
                    content: (
                        <Stack gap="row">
                            <Cluster gap="inline" label={props.labels.dayStripLabel}>
                                {props.view.days.map((day) => (
                                    <Day key={day.id} day={day} />
                                ))}
                            </Cluster>
                            <Meter
                                label={props.labels.weekTitle}
                                value={Math.min(props.view.weekDone, props.view.weekGoal)}
                                maxValue={Math.max(props.view.weekGoal, 1)}
                                valueLabel={props.view.weekLabel}
                            />
                        </Stack>
                    ),
                },
            ]}
        />
    </Section>
)

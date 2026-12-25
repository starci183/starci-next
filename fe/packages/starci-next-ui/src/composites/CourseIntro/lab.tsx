import { Button, Cluster, Progress, Section, Stack, Text } from "@starci/grammar/common"
import { CaseStatus } from "../CaseStatus"
import type { CourseCaseStatus } from "../CourseCaseLoop/types"

/** One case as the intro's lab card lists it: its title and where the learner stands in it. */
export type CourseIntroLabRowView = {
    readonly id: string
    readonly title: string
    readonly status: CourseCaseStatus
    /** The words of the state ("qua", "chua chay"). */
    readonly statusLabel: string
}

/**
 * The lab card beside the intro (owner 2026-11-27, split intro page): the lab on the learner's machine at a glance, its progress, the first
 * cases with their state and the one command that starts it. Every word is resolved by the app.
 */
export type CourseIntroLabView = {
    readonly title: string
    /** The passed figure as the learner reads it ("0 / 8 ca qua"). */
    readonly figure: string
    /** How many cases there are and how many are passed. */
    readonly total: number
    readonly passed: number
    /** The shape of the lab in one line ("2 dich vu · 2 ca binh thuong · 6 ca su co"). */
    readonly meta: string
    /** The first cases, in the order the learner meets them. */
    readonly rows: ReadonlyArray<CourseIntroLabRowView>
    /** The line for the cases not listed ("+ 5 ca"); empty when every case is listed. */
    readonly more: string
    readonly start: string
    /** What finishing means, under the command ("Sua mot file toi khi ca 8 ca deu qua"). */
    readonly caption: string
}

/** What the lab card needs. */
type CourseIntroLabProps = {
    readonly view: CourseIntroLabView
    readonly onStart: () => void
    /** "border" while a notice on the page already holds the primary command. */
    readonly startVariant?: "primary" | "border"
    readonly isLoading?: boolean
}

/**
 * The lab summary of a page's rail, only read and so on the page ground: title and figure, the progress bar, the first cases and, where
 * the page has no other place for it, the start command. The shape of the lab is the header's meta line and is not said again here.
 */
export const CourseIntroLab = (props: CourseIntroLabProps) => {
    const { view } = props
    const isLoading = props.isLoading === true
    return (
        <Section title={view.title} headingLevel={2} isLoading={isLoading} fact={view.figure}>
            <Stack gap="inline">
                <Progress
                    label={view.figure}
                    steps={{ total: view.total, completed: view.passed }}
                    isLoading={isLoading}
                />
                {view.rows.map((row) => (
                    <Cluster key={row.id} gap="identity" justify="between" align="center" wrap={false}>
                        <Text isLoading={isLoading}>{row.title}</Text>
                        <CaseStatus status={row.status} label={row.statusLabel} />
                    </Cluster>
                ))}
                {view.more === "" ? null : (
                    <Text role="caption" tone="muted">
                        {view.more}
                    </Text>
                )}
                {view.start === "" && view.caption === "" ? null : (
                    <Stack gap="identity" align="start">
                        {view.start === "" ? null : (
                            <Button variant={props.startVariant ?? "primary"} onPress={props.onStart} endArrow>
                                {view.start}
                            </Button>
                        )}
                        {view.caption === "" ? null : (
                            <Text role="caption" tone="muted">
                                {view.caption}
                            </Text>
                        )}
                    </Stack>
                )}
            </Stack>
        </Section>
    )
}

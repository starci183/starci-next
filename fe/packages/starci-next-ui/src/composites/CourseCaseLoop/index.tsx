import { Accordion, Cluster, IconTile, InlineStatus, Stack, Text, type MarkState } from "@starci/grammar/common"
import { Confetti } from "../../leaves/Confetti"
import { ITEM_TILE } from "../../leaves/Icon"
import { CaseDetail, CommandLine } from "./detail"
import type { CourseCaseLoopLabels, CourseCaseLoopView, CourseCaseRowView } from "./types"

export type {
    CourseBeforeAfterLabels,
    CourseCaseBeforeAfterView,
    CourseCaseDetailView,
    CourseCaseLoopLabels,
    CourseCaseLoopView,
    CourseCaseRowView,
    CourseCaseSideView,
    CourseCaseStatus,
    CourseCommandView,
    CourseCopyLabels,
    CourseHintLevelView,
    CourseInvariantView,
    CoursePredictView,
    CourseResetView,
    CourseRunTimelineView,
    CourseTimelineEventView,
} from "./types"

/** The state of a case as Grammar's mark reads it. */
const markOf = (row: CourseCaseRowView): MarkState =>
    ({ green: "done", red: "error", error: "error", open: "notRun", locked: "skipped" } as const)[row.status]

/** The tone of a case's number: green once it passes, red while it fails, grey before it runs or while it is locked. */
const TONE_OF = { green: "success", red: "danger", error: "danger", open: "neutral", locked: "neutral" } as const

/** The words of a case row's state at its end. */
const statusOf = (row: CourseCaseRowView) => <InlineStatus state={markOf(row)} label={row.statusLabel} />

/** What a loop page needs. */
type CourseCaseLoopProps = {
    readonly view: CourseCaseLoopView
    readonly labels: CourseCaseLoopLabels
    readonly isLoading?: boolean
    readonly onSelect: (caseId: string) => void
    readonly onHint: (caseId: string, level: number) => void
    /** Called when the learner expands a case's "Kẹt quá? Xem lời giải" (the app records it; the fix then unlocks). */
    readonly onSolution?: (caseId: string) => void
    /** Called when the learner answers a case's prediction question (an option id) or skips it (null). */
    readonly onPredict?: (caseId: string, optionId: string | null) => void
}

/**
 * A loop of a lab, happy or unhappy: the cases in order as one list of hairline rows, each with its state; the selected case carries its
 * detail under its row (no accent on it: the open detail is the mark), so on a phone the detail stands right under the case it belongs
 * to. A line says what the loop is, and the lab's AI tools close it when the loop has them.
 */
export const CourseCaseLoop = (props: CourseCaseLoopProps) => {
    const { view, labels } = props
    return (
        // The main column at the reading measure, centred like every split page (owner 2026-11-28).
        <Stack gap="region" measure="reading">
            {view.intro === "" ? null : <Text as="p">{view.intro}</Text>}
            {/* The cases as HeroUI's accordion through Grammar (owner 2026-11-28: "đọc kĩ accordion của heroui"): each case's head is its round
                number (the 40 of a header), its title and its state; HeroUI draws the caret at the end and turns it when the case opens; the
                open case is the selected one, its detail the panel. */}
            {/* No heading over the cases (owner 2026-11-28, option D "chọn D carbon"): "Unhappy path · 7 trên 7 ca đã qua" repeated the tab, so
                the count is one caption meta line and the accordion keeps the full name as its accessible label. A view shows at most four
                type levels: page title, case title (title.section 16/500), part (label.item 14/500), body (14/400). */}
            <Stack gap="inline">
                <Text as="p" role="caption" tone="muted" isLoading={props.isLoading === true}>
                    {labels.countLine}
                </Text>
                {view.cases.length === 0 ? (
                    <Text as="p" tone="muted">
                        {labels.empty}
                    </Text>
                ) : (
                    <Accordion
                        label={labels.listTitle}
                        headingLevel={2}
                        expandedIds={view.selected === undefined ? [] : [view.selected.id]}
                        onExpandedChange={(ids) => {
                            const opened = ids.find((id) => id !== view.selected?.id)
                            if (opened !== undefined) props.onSelect(opened)
                        }}
                        items={view.cases.map((row, index) => ({
                            id: row.id,
                            title: (
                                // The number and the title at the start, the state at the end, just before HeroUI's caret.
                                <Cluster gap="row" align="center" justify="between" wrap={false}>
                                    <Cluster gap="row" align="center" wrap={false}>
                                        {/* A number is always the round 20, drawn as Grammar's step tile so its numeral matches the parts' numbers (owner 2026-11-28:
                                            "sao số 1 màu xanh nhỏ hơn số 1 nền xám?"); the plate's tone is the case's state. */}
                                        <IconTile step={index + 1} tone={TONE_OF[row.status]} {...ITEM_TILE} />
                                        <Text role="title.section">{row.title}</Text>
                                    </Cluster>
                                    {statusOf(row)}
                                </Cluster>
                            ),
                            content:
                                row.isSelected && view.selected !== undefined ? (
                                    <CaseDetail detail={view.selected} labels={labels} onHint={props.onHint} onSolution={props.onSolution} onPredict={props.onPredict} />
                                ) : null,
                        }))}
                    />
                )}
            </Stack>
            {/* A case turning green is a moment to celebrate (owner 2026-11-28: "pass gì đó nhớ bắn confetti"): one burst per case, only
                when its state turns green while the page is open, never for a case green on arrival. */}
            {view.cases.map((row) => (
                <Confetti key={`confetti-${row.id}`} when={row.status === "green"} />
            ))}
            {view.progress === "" ? null : (
                <Text role="caption" tone="muted">
                    {view.progress}
                </Text>
            )}
            {view.mcp === undefined ? null : <CommandLine command={view.mcp} copy={labels.copy} />}
        </Stack>
    )
}

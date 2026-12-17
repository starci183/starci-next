import { Button } from "@starci/grammar/common"
import { LessonLabPanel } from "../LessonLabPanel"
import { SlotView } from "../SlotView"
import type {
    CourseLessonLabData,
    CourseLessonLabHandlers,
    CourseLessonLabPanelView,
    CourseLessonLabPart,
} from "./types"

export type {
    CourseLessonLabData,
    CourseLessonLabHandlers,
    CourseLessonLabLabels,
    CourseLessonLabPanelView,
    CourseLessonLabPart,
} from "./types"

interface CourseLessonLabProps {
    readonly data: CourseLessonLabData
    readonly on: CourseLessonLabHandlers
    readonly part: CourseLessonLabPart
}

/** Renders the lab panel (or its standalone notice) for the active lesson stage. */
export const CourseLessonLab = (props: CourseLessonLabProps) => {
    const { lab, placeholder, labels } = props.data
    if (props.part === "notice") {
        if (!("items" in lab)) return null
        return (
            <LessonLabPanel
                body={lab.items.body}
                notice={lab.items.notice}
                labels={labels.panel}
                part="notice"
                on={props.on}
            />
        )
    }
    return (
        <SlotView<CourseLessonLabPanelView>
            slot={lab}
            placeholder={placeholder}
            labels={labels.slot}
            forbidden="notice"
            forbiddenAction={
                <Button variant="primary" href={labels.plansHref}>
                    {labels.upgrade}
                </Button>
            }
            onRetry={props.on.retry}
            render={(view, isLoading) => (
                <LessonLabPanel
                    body={view.body}
                    notice={view.notice}
                    labels={labels.panel}
                    part={props.part}
                    isLoading={isLoading}
                    on={props.on}
                />
            )}
        />
    )
}

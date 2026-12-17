import type { LabBody, LabNoticeView, LessonLabActions, LessonLabLabels } from "../LessonLabPanel"
import type { DataSlot, SlotLabels } from "../SlotView"

/** Which section of the lab panel to render. */
export type CourseLessonLabPart = "all" | "notice" | "panel"

/** Resolved view data inside the lab panel slot. */
export interface CourseLessonLabPanelView {
    readonly body: LabBody
    readonly notice: LabNoticeView | undefined
}

/** Labels required by the lab panel slot. */
export interface CourseLessonLabLabels {
    readonly panel: LessonLabLabels
    readonly slot: SlotLabels
    readonly upgrade: string
    readonly plansHref: string
}

/** Lab panel data passed into the course lesson block. */
export interface CourseLessonLabData {
    readonly lab: DataSlot<CourseLessonLabPanelView>
    readonly placeholder: CourseLessonLabPanelView
    readonly labels: CourseLessonLabLabels
}

/** Actions handled by the lab panel. */
export interface CourseLessonLabHandlers extends LessonLabActions {
    readonly retry: () => void
    readonly runTests: () => void
    readonly setChaos: (chaosIds: ReadonlyArray<string>) => void
}

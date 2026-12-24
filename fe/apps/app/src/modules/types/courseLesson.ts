import type { AlertAction } from "@starci/grammar/common"
import type {
    CourseArchitectureLabels,
    CourseArchitectureRailView,
    CourseArchitectureView,
    CourseAuditLabels,
    CourseAuditRailView,
    CourseAuditView,
    CourseCaseLoopLabels,
    CourseCaseLoopView,
    CourseIntroLabels,
    CourseIntroLabView,
    CourseIntroView,
    CourseLessonLabData,
    CourseLessonLabHandlers,
    CoursePatternLabels,
    CoursePatternView,
    CourseProductionLabels,
    CourseProductionView,
    DataSlot,
    SlotLabels,
} from "@starci-next/ui"

/** Valid page tab identifiers in a course lesson. */
export type CourseLessonTab = "intro" | "setup" | "architecture" | "happy" | "unhappy" | "pattern" | "submit" | "audit"

/** Optional action button on a lesson notice banner. */
export interface CourseNoticeAction {
    readonly label: string
    readonly page: CourseLessonTab | undefined
    readonly caseId: string | undefined
}

/** A banner notice displayed above a lesson page. */
export interface CourseLessonNoticeView {
    readonly title: string
    readonly text: string
    readonly action: CourseNoticeAction | undefined
    readonly isPlans: boolean
}

/** Next-page navigation descriptor in the lesson header. */
export interface CourseLessonNext {
    readonly label: string
    readonly page: CourseLessonTab
}

/** One page tab item in the lesson header. */
export interface CourseLessonTabTab {
    readonly id: CourseLessonTab
    readonly label: string
}

/** Resolved view data inside the lesson slot. */
export interface CourseLessonScreenView {
    readonly lessonId: string
    readonly courseId: string
    readonly courseTitle: string
    readonly page: CourseLessonTab
    readonly title: string
    readonly description: string
    readonly meta: string
    readonly next: CourseLessonNext | undefined
    /** The submit page of a lesson that passed: what comes next is another lesson. */
    readonly isDone: boolean
    readonly missing: CourseLessonNoticeView | undefined
    readonly hintNotice: CourseLessonNoticeView | undefined
    readonly intro: CourseIntroView
    readonly introLab: CourseIntroLabView
    readonly loop: CourseCaseLoopView
    readonly loopKind: "happy" | "unhappy"
    readonly pattern: CoursePatternView
    readonly patternLab: CourseIntroLabView
    readonly architecture: CourseArchitectureView
    readonly architectureRail: CourseArchitectureRailView
    readonly production: CourseProductionView | undefined
    readonly audit: CourseAuditView
    readonly auditRail: CourseAuditRailView | undefined
}

/** Labels for {@link CourseLessonBase}. */
export interface CourseLessonLabels {
    readonly breadcrumbs: string
    readonly essentials: string
    readonly tabsLabel: string
    readonly pages: Readonly<Record<CourseLessonTab, string>>
    readonly pageTabs: ReadonlyArray<CourseLessonTabTab>
    readonly upgrade: string
    readonly dismiss: string
    readonly nextLesson: string
    readonly intro: CourseIntroLabels
    readonly pattern: CoursePatternLabels
    readonly architecture: CourseArchitectureLabels
    readonly production: CourseProductionLabels
    readonly audit: CourseAuditLabels
    readonly loop: CourseCaseLoopLabels
    readonly signIn: string
    readonly forbidden: string
}

/** Resolved view data for {@link CourseLessonBase}. */
export interface CourseLessonData {
    readonly slot: DataSlot<CourseLessonScreenView>
    readonly placeholder: CourseLessonScreenView
    readonly slotLabels: SlotLabels
    readonly errorText: string
    readonly labels: CourseLessonLabels
    readonly catalogHref: string
    readonly plansHref: string
    readonly isGuest: boolean
    readonly signInHref: string
    readonly lab: CourseLessonLabData
}

/** Actions handled by {@link CourseLessonBase}. */
export interface CourseLessonHandlers {
    readonly retry: () => void
    readonly openPage: (page: CourseLessonTab, caseId?: string) => void
    readonly selectCase: (caseId: string) => void
    readonly openHint: (caseId: string, level: number) => void
    readonly openSolution: (caseId: string) => void
    readonly predict: (caseId: string, optionId: string | null) => void
    readonly dismissHint: () => void
    readonly openPlans: () => void
    readonly lab: CourseLessonLabHandlers
}

/** Props for {@link CourseLessonBase}: the resolved props and the actions of the screen. */
export interface CourseLessonBaseProps {
    readonly props: CourseLessonData
    readonly on: CourseLessonHandlers
}

/** The one way out a page notice offers: the plans, the page it names, or else putting the notice away. */
export const noticeActionOf = (notice: CourseLessonNoticeView, base: CourseLessonBaseProps): AlertAction => {
    const { action } = notice
    if (action !== undefined && notice.isPlans) return { label: action.label, href: base.props.plansHref }
    const { page } = action ?? { page: undefined }
    if (action !== undefined && page !== undefined) {
        return { label: action.label, onAction: () => base.on.openPage(page, action.caseId) }
    }
    return { label: base.props.labels.dismiss, onAction: base.on.dismissHint }
}

/**
 * The header's next command is filled only while nothing on the page claims the reader first: a page that came too early (its notice
 * holds the way back), a setup whose lab is not built yet (the build button is the task) and a loop with a case still to pass leave it bordered.
 */
export const nextVariantOf = (view: CourseLessonScreenView, props: CourseLessonBaseProps): "primary" | "border" => {
    if (view.missing !== undefined) return "border"
    const { lab } = props.props.lab
    if (
        view.page === "setup" &&
        "items" in lab &&
        lab.items.body.shape === "setup" &&
        lab.items.body.ready === undefined
    )
        return "border"
    if ((view.page === "happy" || view.page === "unhappy") && view.loop.cases.some((each) => each.status !== "green"))
        return "border"
    return "primary"
}

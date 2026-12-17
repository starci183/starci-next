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
    CoursePatternLabels,
    CoursePatternView,
    CourseProductionLabels,
    CourseProductionView,
    DataSlot,
    LabBody,
    LabNoticeView,
    LessonLabActions,
    LessonLabLabels,
    SlotLabels,
} from "@starci-next/ui"

/** Valid page tab identifiers in a course lesson. */
export type CourseLessonTab = "intro" | "setup" | "architecture" | "happy" | "unhappy" | "pattern" | "submit" | "audit"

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

/** Lab panel data passed into {@link CourseLessonBase}. */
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

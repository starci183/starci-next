import type {
    CourseArchitectureLabels,
    CourseArchitectureRailView,
    CourseArchitectureView,
    CourseAuditLabels,
    CourseAuditRailView,
    CourseAuditView,
    CourseCaseLoopLabels,
    CourseCaseLoopView,
    CourseIntroLabView,
    CourseIntroLabels,
    CourseIntroView,
    CoursePatternLabels,
    CoursePatternView,
    CourseProductionLabels,
    CourseProductionView,
    DataSlot,
    SlotLabels,
} from "@starci-next/ui"
import { PLACEHOLDER_ARCHITECTURE } from "./architecture"
import { EMPTY_AUDIT } from "./audit"
import type { CoursePage } from "./pages"
import type { LabCaseResult } from "./views"

/** What the route hands the lesson page: the lesson in the address and the raw `page` and `case` queries. */
export type CourseLessonRoute = {
    readonly courseId: string
    readonly lessonId: string
    readonly page: string | undefined
    readonly caseId: string | undefined
}

type CourseNoticeViewAction = {
    readonly label: string
    readonly page: CoursePage | undefined
    readonly caseId: string | undefined
}

/** A notice above the page body: what is the case and the one way out of it, to a page of the lesson or to the plans. */
export type CourseNoticeView = {
    readonly title: string
    readonly text: string
    readonly action: CourseNoticeViewAction | undefined
    readonly isPlans: boolean
}

type CourseLessonViewNext = { readonly label: string; readonly page: CoursePage }
type CourseLessonViewFaultyItem = { readonly file: string; readonly lines: ReadonlyArray<number> }

/** The lesson as the page draws it: the band, the pages' views and what the lab panel beside a loop is handed. */
export type CourseLessonView = {
    readonly lessonId: string
    readonly courseId: string
    readonly courseTitle: string
    readonly page: CoursePage
    readonly title: string
    readonly description: string
    readonly meta: string
    readonly next: CourseLessonViewNext | undefined
    /** The submit page of a lesson that passed: what comes next is another lesson. */
    readonly isDone: boolean
    readonly missing: CourseNoticeView | undefined
    readonly hintNotice: CourseNoticeView | undefined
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
    readonly caseResult: LabCaseResult | undefined
    readonly faulty: ReadonlyArray<CourseLessonViewFaultyItem>
    readonly hintsOpened: number
    readonly timeSpentMs: number
}

/** What the learner does on the page. */
export type CourseLessonActions = {
    readonly retry: () => void
    readonly openPage: (page: CoursePage, caseId?: string) => void
    readonly selectCase: (caseId: string) => void
    readonly openHint: (caseId: string, level: number) => void
    readonly openSolution: (caseId: string) => void
    readonly predict: (caseId: string, optionId: string | null) => void
    readonly dismissHint: () => void
    readonly openPlans: () => void
}

type CourseLessonBlockLabelsPageTabsItem = { readonly id: CoursePage; readonly label: string }

/** The words the block draws with. */
export type CourseLessonBlockLabels = {
    readonly breadcrumbs: string
    readonly essentials: string
    readonly tabsLabel: string
    readonly pages: Readonly<Record<CoursePage, string>>
    readonly pageTabs: ReadonlyArray<CourseLessonBlockLabelsPageTabsItem>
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

type CourseLessonScreenProps = {
    readonly slot: DataSlot<CourseLessonView>
    readonly placeholder: CourseLessonView
    readonly slotLabels: SlotLabels
    readonly errorText: string
    readonly labels: CourseLessonBlockLabels
    readonly catalogHref: string
    readonly plansHref: string
    readonly isGuest: boolean
    readonly signInHref: string
}

/** The connected lesson page. */
export type CourseLessonScreen = {
    readonly props: CourseLessonScreenProps
    readonly on: CourseLessonActions
}

const PLACEHOLDER_DIAGRAM = ["flowchart LR", "    a[ ]"].join("\n")

/** A blank lesson of the same shape as a read one: the skeleton of the first read draws from it. */
export const PLACEHOLDER_VIEW: CourseLessonView = {
    lessonId: "",
    courseId: "",
    courseTitle: "",
    page: "intro",
    title: "",
    description: "",
    meta: "",
    next: undefined,
    missing: undefined,
    hintNotice: undefined,
    intro: {
        explainer: undefined,
        hook: undefined,
        diagram: PLACEHOLDER_DIAGRAM,
        services: [1, 2, 3].map((n) => ({ id: `service-${n}`, title: "", description: "" })),
        outcomes: [1, 2, 3].map((n) => ({ id: `outcome-${n}`, can: "", caseTitle: "" })),
        requires: [],
        terms: [],
        narrator: { avatar: undefined, label: "", title: "" },
    },
    introLab: {
        title: "",
        figure: "",
        total: 0,
        passed: 0,
        meta: "",
        rows: [1, 2, 3].map((n) => ({ id: `case-${n}`, title: "", status: "open" as const, statusLabel: "" })),
        more: "",
        start: "",
        caption: "",
    },
    loop: {
        intro: "",
        progress: "",
        cases: [1, 2, 3].map((n) => ({
            id: `case-${n}`,
            title: "",
            status: "open" as const,
            statusLabel: "",
            isSelected: false,
        })),
        selected: undefined,
        mcp: undefined,
    },
    loopKind: "happy",
    pattern: {
        lead: "",
        question: "",
        retell: [],
        concept: "",
        conceptBrief: "",
        steps: [1, 2, 3].map((n) => ({
            id: `step-${n}`,
            question: "",
            did: "",
            gain: "",
            englishName: "",
            isGreen: false,
            stateLabel: "",
        })),
        answer: "",
        asker: "",
        terms: [],
        narrator: { avatar: undefined, label: "", title: "" },
    },
    patternLab: { title: "", figure: "", total: 0, passed: 0, meta: "", rows: [], more: "", start: "", caption: "" },
    architecture: PLACEHOLDER_ARCHITECTURE,
    architectureRail: {
        title: "",
        facts: [1, 2, 3].map((n) => ({ id: `fact-${n}`, label: "", value: "" })),
        servicesTitle: "",
        services: [1, 2, 3].map((n) => ({ id: `service-${n}`, title: "", description: "" })),
        depsTitle: "",
        deps: [],
    },
    isDone: false,
    production: undefined,
    audit: EMPTY_AUDIT,
    auditRail: undefined,
    caseResult: undefined,
    faulty: [],
    hintsOpened: 0,
    timeSpentMs: 0,
}

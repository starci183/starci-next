export type {
    ReviewOutcomeView,
    ReviewPanelLabels,
    ReviewPreviewView,
    DataSlot,
    SlotLabels,
    SlotRead,
} from "@starci-next/ui"
export { DEFAULT_PRACTICE_LANGUAGE, PRACTICE_LANGUAGES, PRACTICE_SOLVE_PLACEHOLDER } from "./practice"
export type {
    PracticeHintView,
    PracticeNextView,
    PracticeSolutionView,
    PracticeLanguageId,
    PracticePatternRow,
    PracticeProblemItemView,
    PracticeProblemView,
    PracticeProgress,
    PracticeSubmissionView,
    PracticeOutcome,
} from "./practice"
export type {
    ReviewDeckSummaryView,
    ReviewFlipView,
    ReviewGrade,
    ReviewGradeResultView,
    ReviewIntervalsView,
    RecallItemView,
    ReviewQueueItemView,
    ReviewTodayView,
} from "./review"
export type { ReviewSessionScreen } from "./reviewView"
export type {
    ExperienceCardView,
    ExperienceChip,
    ExperienceClaimView,
    ExperienceListView,
    ExperienceWayView,
    ReviewQueueLabels,
    ReviewQueueScreenView,
} from "./experience"
export type { AppHeaderLanguage, AppHeaderTheme, AppHeaderAccountShape, AppHeaderBaseProps } from "./appHeader"
export type { AuthNoticeTone, AuthNoticeView, FieldErrors } from "./authNotice"
export type {
    ChipView,
    ConceptCardView,
    ConceptDraftView,
    DevicesPairStep,
    EvidenceChipView,
    EvidenceRunView,
    ProjectDetailLabels,
    ProjectDetailView,
    ProjectMachineView,
    ProjectMilestoneLabels,
    ProjectMilestoneView,
    ReviewAnswerPart,
    ReviewBackView,
    ReviewGradeButton,
    ReviewItemCommands,
    ReviewItemScreen,
    ReviewSessionLabels,
    ReviewSummaryScreen,
} from "@starci-next/ui"
export type { AppSidebarEntry, AppSidebarGroupShape, AppSidebarBaseProps } from "./appSidebar"
export { HARNESS_PARTS, HARNESS_TOOLS } from "./harness"
export type {
    HarnessBuildRowView,
    HarnessBuildView,
    HarnessDocRowView,
    HarnessDocView,
    HarnessDoctorView,
    HarnessE2eCaseView,
    HarnessE2eOutcome,
    HarnessGuideRowView,
    HarnessGuideView,
    HarnessHubPartView,
    HarnessOutlineEntry,
    HarnessPart,
    HarnessProbeView,
    HarnessSectionView,
    HarnessStageView,
    HarnessTool,
    HarnessTrialView,
    HarnessVerdict,
} from "./harness"
export type {
    ProfileCvLine,
    ProfileCvLinkView,
    ProfileCvView,
    ProfileDeviceView,
    ProfileFigure,
    ProfileFiguresView,
    ProfileHubLabels,
    ProfileHubViews,
    ProfileIdentityView,
    ProfilePlanView,
    ProgressActivityEntry,
    ProgressBlockView,
    ProgressFigureView,
    ProgressLabels,
    ProgressListView,
    ProgressPageView,
    ProgressRowView,
    ProgressWaitingView,
    CiRunView,
    CodeReadRubricRow,
    CvPreviewView,
    ConceptProbeLine,
    ProjectConceptLabels,
    ProjectConceptView,
    PublicCvBaseProps,
    PublicCvLabels,
    PublicCvFigureView,
    PublicCvLineView,
    PublicCvScreenView,
    PublicCvShareLabels,
    PublicCvSourceView,
    DeviceRow,
    DevicesLabels,
    DevicesRelayGuide,
    DevicesPairBaseProps,
    DevicesRule,
    PracticeSolveBaseProps,
    PracticeSolveView,
} from "@starci-next/ui"
export {
    CV_LINK_PLACEHOLDER,
    DEVICES_PLACEHOLDER,
    FIGURES_PLACEHOLDER,
    IDENTITY_PLACEHOLDER,
    PLAN_PLACEHOLDER,
} from "@starci-next/ui"
export { slotFrameOf } from "./slot"
export { stageRowOf } from "./harnessBuild"
export type {
    CourseLessonBaseProps,
    CourseLessonNoticeView,
    CourseLessonScreenView,
    CourseLessonTab,
} from "./courseLesson"
export type { ExperienceListActions, ExperienceListBaseProps, ExperienceListLabels } from "./experienceList"
export type {
    HarnessBuildBaseProps,
    HarnessBuildScreenView,
    HarnessSelectedStageView,
    HarnessStageItemView,
} from "./harnessBuild"
export type {
    ComparisonRow,
    FaqRow,
    PlanOption,
    PremiumPlansBaseProps,
    PremiumPlansLabels,
    PremiumPlansShape,
} from "./premiumPlans"
export type { ProjectMilestoneBaseProps, ProjectMilestoneData } from "./projectMilestone"
export type {
    ReviewTodayBaseProps,
    ReviewTodayLabels,
    ReviewTodayPrimaryAction,
    ReviewTodayScreenView,
} from "./reviewToday"
export type { ProjectDetailBaseProps, ProjectDetailPartProps } from "./projectDetail"
export type { ProjectRowView, ProjectsListBaseProps, ProjectsListData, ProjectsListView } from "./projectsList"
export type { HarnessPageEmpty, HarnessPageFailure, HarnessPageNotices, HarnessWayBack } from "./harness"
export type { ConnectAiBaseProps, ConnectAiLabels, ConnectAiToken } from "./connectAi"
export type {
    HarnessGuideBaseProps,
    HarnessGuideDoctorView,
    HarnessGuideNavItem,
    HarnessGuidePageView,
} from "./harnessGuide"
export type { HarnessTrialItemView, HarnessTrialsBaseProps, HarnessTrialsLabels } from "./harnessTrials"
export type {
    HarnessDoctorPanelView,
    HarnessGuideItemView,
    HarnessMachineView,
    HarnessProbeItemView,
    HarnessUseBaseProps,
    HarnessUseToolOption,
    HarnessVerdictView,
} from "./harnessUse"
export type { PracticeCatalogBaseProps, PracticeCatalogHeaderAction, PracticePatternItemView } from "./practiceCatalog"
export type { ProjectChoice, ProjectNewLabels, ProjectNewState, ProjectCreatedView } from "./projectNew"
export type { EndReviewerQuestion, ReviewQueueActions, ReviewQueueData } from "./reviewQueue"
export { PROJECT_DETAIL_PLACEHOLDER } from "./projectDetail"
export { PROJECT_MILESTONE_PLACEHOLDER } from "./projectMilestone"
export type { HubWords, HubScreen, HubLabelSet } from "./hub"
export { nextVariantOf, noticeActionOf } from "./courseLesson"

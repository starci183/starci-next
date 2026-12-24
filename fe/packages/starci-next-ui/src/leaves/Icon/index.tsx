import type { IconSourceProps } from "@starci/grammar/common"
import type { ReactElement } from "react"
import {
    AcademicCapIcon,
    ArrowPathIcon,
    Bars3Icon,
    BellIcon,
    BoltIcon,
    CheckBadgeIcon,
    CheckCircleIcon,
    CheckIcon,
    ChevronDoubleLeftIcon,
    ChevronDoubleRightIcon,
    ClockIcon,
    CodeBracketIcon,
    CommandLineIcon,
    ComputerDesktopIcon,
    CreditCardIcon,
    CubeIcon,
    DocumentDuplicateIcon,
    DocumentTextIcon,
    ExclamationTriangleIcon,
    FolderIcon,
    LanguageIcon,
    LightBulbIcon,
    LinkIcon,
    LockClosedIcon,
    MapIcon,
    MoonIcon,
    PlayIcon,
    PowerIcon,
    QuestionMarkCircleIcon,
    ShareIcon,
    SignalSlashIcon,
    SparklesIcon,
    SunIcon,
    UserCircleIcon,
} from "@heroicons/react/24/outline"

/** The decorative check mark that bullets a benefit. */
export const Icon = () => <CheckIcon width={24} height={24} aria-hidden="true" />
type LockIconProps = { readonly label: string }
/** The lock that marks what needs Premium, named for assistive technology by `label`. */
export const LockIcon = (props: LockIconProps) => (
    <LockClosedIcon width={16} height={16} role="img" aria-label={props.label} />
)
type LockGlyphProps = IconSourceProps
/** The outline lock of what is not open yet, drawn beside the word that says so. */
export const LockGlyph = (props: LockGlyphProps): ReactElement => <LockClosedIcon {...props} />
type InterviewerGlyphProps = IconSourceProps
/** The interviewer's glyph, for the icon tile beside the question the interviewer asks. */
export const InterviewerGlyph = (props: InterviewerGlyphProps): ReactElement => <UserCircleIcon {...props} />
type DoneIconProps = { readonly label: string }
/** The check that marks a finished part, named for assistive technology by `label`. */
export const DoneIcon = (props: DoneIconProps): ReactElement => (
    <CheckIcon width={16} height={16} role="img" aria-label={props.label} />
)
type LanguageGlyphProps = IconSourceProps
/** The translate glyph that stands for choosing the language. */
export const LanguageGlyph = (props: LanguageGlyphProps) => <LanguageIcon {...props} />
type MenuGlyphProps = IconSourceProps
/** The three-bar glyph of the menu trigger that replaces inline navigation on compact width. */
export const MenuGlyph = (props: MenuGlyphProps) => <Bars3Icon {...props} />
type BellGlyphProps = IconSourceProps
/** The bell that stands for the reader's notifications. */
export const BellGlyph = (props: BellGlyphProps) => <BellIcon {...props} />
type SunGlyphProps = IconSourceProps
/** The sun on the theme switch's thumb while the light theme is on. */
export const SunGlyph = (props: SunGlyphProps) => <SunIcon {...props} />
type MoonGlyphProps = IconSourceProps
/** The moon on the theme switch's thumb while the dark theme is on. */
export const MoonGlyph = (props: MoonGlyphProps) => <MoonIcon {...props} />
type LearnGlyphProps = IconSourceProps
/** The outline glyph of the learn home; the sidebar draws it. */
export const LearnGlyph = (props: LearnGlyphProps) => <AcademicCapIcon {...props} />
type EssentialsGlyphProps = IconSourceProps
/** The outline glyph of the essentials; the sidebar draws it. */
export const EssentialsGlyph = (props: EssentialsGlyphProps) => <LightBulbIcon {...props} />
type ReviewGlyphProps = IconSourceProps
/** The outline glyph of spaced review; the sidebar draws it. */
export const ReviewGlyph = (props: ReviewGlyphProps) => <ArrowPathIcon {...props} />
type PracticeGlyphProps = IconSourceProps
/** The outline glyph of code practice; the sidebar draws it. */
export const PracticeGlyph = (props: PracticeGlyphProps) => <CodeBracketIcon {...props} />
type IncidentsGlyphProps = IconSourceProps
/** The outline glyph of incidents; the sidebar draws it. */
export const IncidentsGlyph = (props: IncidentsGlyphProps) => <ExclamationTriangleIcon {...props} />
type ProjectsGlyphProps = IconSourceProps
/** The outline glyph of projects; the sidebar draws it. */
export const ProjectsGlyph = (props: ProjectsGlyphProps) => <FolderIcon {...props} />
type AgentsGlyphProps = IconSourceProps
/** The outline glyph of agents and AI; the sidebar draws it. */
export const AgentsGlyph = (props: AgentsGlyphProps) => <SparklesIcon {...props} />
type ExperienceGlyphProps = IconSourceProps
/** The outline glyph of verified experience; the sidebar draws it. */
export const ExperienceGlyph = (props: ExperienceGlyphProps) => <CheckBadgeIcon {...props} />
type ProfileGlyphProps = IconSourceProps
/** The outline glyph of the profile; the sidebar draws it. */
export const ProfileGlyph = (props: ProfileGlyphProps) => <UserCircleIcon {...props} />
type CollapseGlyphProps = IconSourceProps
/** The outline double chevron of the sidebar's collapse button. */
export const CollapseGlyph = (props: CollapseGlyphProps) => <ChevronDoubleLeftIcon {...props} />
type ExpandGlyphProps = IconSourceProps
/** The outline double chevron of the collapsed sidebar's open button. */
export const ExpandGlyph = (props: ExpandGlyphProps) => <ChevronDoubleRightIcon {...props} />
type FileGlyphProps = IconSourceProps
/** The page-with-lines glyph that leads a file row or a case-study row. */
export const FileGlyph = (props: FileGlyphProps) => <DocumentTextIcon {...props} />
type PlayGlyphProps = IconSourceProps
/** The outline play triangle for primary continue/start buttons. */
export const PlayGlyph = (props: PlayGlyphProps) => <PlayIcon {...props} />
type TerminalGlyphProps = IconSourceProps
/** The outline terminal prompt for relay install steps. */
export const TerminalGlyph = (props: TerminalGlyphProps) => <CommandLineIcon {...props} />
type PairGlyphProps = IconSourceProps
/** The outline chain link for machine pairing steps. */
export const PairGlyph = (props: PairGlyphProps) => <LinkIcon {...props} />
type FolderGlyphProps = IconSourceProps
/** The outline folder for lab directory steps. */
export const FolderGlyph = (props: FolderGlyphProps) => <FolderIcon {...props} />
type DeviceGlyphProps = IconSourceProps
/** The outline desktop computer for paired machines. */
export const DeviceGlyph = (props: DeviceGlyphProps) => <ComputerDesktopIcon {...props} />
type PlanGlyphProps = IconSourceProps
/** The outline card for the learner's plan. */
export const PlanGlyph = (props: PlanGlyphProps) => <CreditCardIcon {...props} />
type PathGlyphProps = IconSourceProps
/** The heavy check of the verified CV link picture, sized for its 1200 by 630 canvas. */
export const PreviewTickGlyph = (): ReactElement => <CheckIcon width={56} height={56} strokeWidth={3} />

type PreviewLogoProps = { readonly source: string }
/** The product logo on the verified CV link picture, inside a vector frame: the picture renderer draws no component that loads.
 * @brand-mark
 */
export const PreviewLogo = (props: PreviewLogoProps): ReactElement => (
    <svg width={80} height={80} viewBox="0 0 80 80">
        <image href={props.source} width={80} height={80} />
    </svg>
)

type ShareGlyphProps = IconSourceProps
/** The outline "share to another app" glyph. */
export const ShareGlyph = (props: ShareGlyphProps) => <ShareIcon {...props} />

/** The outline map for the learning path row. */
export const PathGlyph = (props: PathGlyphProps) => <MapIcon {...props} />

type ItemTileSize = { readonly size: "item" }
/** Standard item-sized IconTile prop bundle (`size="item"`). */
export const ITEM_TILE: ItemTileSize = { size: "item" }

type NumberLeading = { readonly step: number }
/** Builds the numbered leading tile descriptor for an ordered list row. */
export const numberLeading = (n: number): NumberLeading => ({ step: n })

type GlyphComponent = (props: IconSourceProps) => ReactElement

/** Situation tile glyphs keyed by kind, with a bolt fallback. */
export const situationGlyphOf = (kind: string): GlyphComponent => {
    const map: Readonly<Record<string, GlyphComponent>> = {
        normal: (props) => <CheckCircleIcon {...props} />,
        stock: (props) => <CubeIcon {...props} />,
        slow: (props) => <ClockIcon {...props} />,
        flaky: (props) => <SignalSlashIcon {...props} />,
        duplicate: (props) => <DocumentDuplicateIcon {...props} />,
        crash: (props) => <PowerIcon {...props} />,
        lost: (props) => <QuestionMarkCircleIcon {...props} />,
        failure: (props) => <ExclamationTriangleIcon {...props} />,
    }
    return map[kind] ?? ((props) => <BoltIcon {...props} />)
}

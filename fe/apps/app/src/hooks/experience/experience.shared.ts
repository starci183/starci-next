import type { BadgeTone, InlineStatusState } from "@starci/grammar/common"
import type { LearnerProgress, MyExperienceView } from "@/hooks/swr"
import { localized } from "@/modules/course-lesson"
import { ApiFailure } from "@/modules/failure"
import { APP_ROUTES } from "@/modules/routes"
import type { ExperienceClaimView, ExperienceWayView } from "@/modules/types"
import type { ExperienceListCopy } from "./useExperienceListCopy"

/** The account roles of the review side (data.career.reviewer); a role in the browser only chooses what to draw. */
export const SIGNER_ROLES = { teacher: "TEACHER", reviewer: "REVIEWER" } as const

/** The states of an item, in the order the canvas tabs list them. */
export const EXPERIENCE_TABS = [
    "all",
    "verified",
    "pending-review",
    "ai-graded",
    "returned",
    "practising",
    "revoked",
] as const

/** The sources of an item, as the filter chips list them; the part of an item picks its source. */
export const EXPERIENCE_SOURCES = ["all", "essentials", "projects", "harness", "practice"] as const

/** One source chip of the learner's list. */
export type ExperienceSource = (typeof EXPERIENCE_SOURCES)[number]

/** The source an item belongs to; a part the list does not name (the retired incidents) reads as Essentials. */
export const sourceOfPart = (part: string): ExperienceSource =>
    part === "projects" || part === "harness" || part === "practice" ? part : "essentials"

/** One tab of the learner's list. */
export type ExperienceTab = (typeof EXPERIENCE_TABS)[number]

/** The run state of the badge: verified done, pending waits, AI-graded paused until sent, returned and revoked error, practising runs. */
const RUN_STATES: Readonly<Record<string, InlineStatusState>> = {
    verified: "done",
    "pending-review": "waiting",
    "ai-graded": "pending",
    returned: "error",
    revoked: "error",
    practising: "inProgress",
}

/** The run state of a state; an unknown state has none. */
export const runStateOf = (state: string): InlineStatusState | undefined => RUN_STATES[state]

/** The tone of an SLA badge. */
const SLA_TONES: Record<string, BadgeTone> = { "on-time": "neutral", "due-soon": "warning", overdue: "danger" }

/** The badge tone of where a pending item stands against its deadline. */
export const slaToneOf = (sla: string): BadgeTone => SLA_TONES[sla] ?? "neutral"

/** A template line as plain text: the bold markers of the catalog are dropped, the words kept. */
export const plainLineOf = (line: string): string => line.replaceAll("**", "")

/** The signer role the session asserts, or undefined for a learner. */
export const signerRoleOf = (roles: ReadonlyArray<string> | undefined): string | undefined => {
    if (roles?.includes(SIGNER_ROLES.teacher) === true) return SIGNER_ROLES.teacher
    return roles?.includes(SIGNER_ROLES.reviewer) === true ? SIGNER_ROLES.reviewer : undefined
}

/** The stable code of a refusal, or `other`; the screens branch on the code and never on the status. */
export const failureCodeOf = (error: unknown): string =>
    error instanceof ApiFailure && error.code !== undefined ? error.code : "other"

/** Whether the learner can send the item for review now. */
export const isSendable = (state: string): boolean => state === "ai-graded" || state === "returned"

/** The refusal codes the queue words; any other refusal reads as a failed save. */
export const REVIEW_REFUSALS: ReadonlySet<string> = new Set([
    "CAREER_REVIEW_NOTE_REQUIRED",
    "CAREER_REVIEW_FORBIDDEN",
    "CAREER_SELF_REVIEW",
    "CAREER_REVIEW_CONFLICT",
    "CAREER_NOT_VERIFIED",
])

type NamedItemLine = { readonly vi: string; readonly en?: string | null }

/** What naming an item reads: its submitted and drafted lines and its subject. */
export type NamedItem = {
    readonly line: NamedItemLine | null
    readonly draftLine: NamedItemLine | null
    readonly subject: string
}

/** The name of an item under review: its line once drafted, in the reader's language, else its subject. */
export const itemNameOf = (item: NamedItem, locale: string): string => {
    const line = item.line ?? item.draftLine
    const plain = line === null ? "" : plainLineOf(localized(line, locale))
    return plain === "" ? item.subject : plain
}

const CLAUSE_END = /[;,(]|:(?!\/\/)|\.(?=\s|$)/
const CRUMB_MAX = 28

const stripUrlTail = (text: string): string => {
    const lower = text.toLowerCase()
    const httpAt = lower.indexOf("http://")
    const httpsAt = lower.indexOf("https://")
    const urlAt = httpAt >= 0 && httpsAt >= 0 ? Math.min(httpAt, httpsAt) : Math.max(httpAt, httpsAt)
    if (urlAt <= 0) return text.trim()
    const before = text.slice(0, urlAt).trimEnd()
    const lastSpace = before.lastIndexOf(" ")
    if (lastSpace > 0 && before.length - lastSpace - 1 <= 3) return before.slice(0, lastSpace).trimEnd()
    return before
}

/** The short name of an item for its page heading: the first clause of its line before any web address. */
export const itemShortNameOf = (item: NamedItem, locale: string): string => {
    const name = itemNameOf(item, locale)
    const clause = stripUrlTail(name.split(CLAUSE_END)[0] ?? "")
    return clause === "" ? name : clause
}

/** Cuts a name to at most {@link CRUMB_MAX} characters on a word boundary, ending with an ellipsis when cut. */
export const crumbOf = (name: string): string => {
    if (name.length <= CRUMB_MAX) return name
    const cut = name.slice(0, CRUMB_MAX)
    const space = cut.lastIndexOf(" ")
    return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`
}

/** The parts the sidebar names and reviewers may be appointed to. */
export const SIDEBAR_PARTS = ["essentials", "projects", "harness", "practice"] as const
const SIDEBAR_PART_SET: ReadonlySet<string> = new Set(SIDEBAR_PARTS)

/** A part the sidebar names. */
export type SidebarPart = (typeof SIDEBAR_PARTS)[number]

/** Whether the sidebar names this part. */
export const isSidebarPart = (part: string): part is SidebarPart => SIDEBAR_PART_SET.has(part)

const WAY_ROUTES: Readonly<Record<string, string>> = {
    essentials: APP_ROUTES.essentials,
    projects: APP_ROUTES.projects,
    harness: APP_ROUTES.harness,
}

type ExperienceWayInput = { readonly id: string; readonly title: string; readonly text: string }

/** The four ways in, as rows, for a learner with no item yet. */
export const experienceWaysOf = (ways: ReadonlyArray<ExperienceWayInput>): ReadonlyArray<ExperienceWayView> =>
    ways.map((way) => ({
        id: way.id,
        title: way.title,
        description: way.text,
        href: WAY_ROUTES[way.id] ?? APP_ROUTES.practice,
    }))

const isPatternClaimed = (items: ReadonlyArray<MyExperienceView["items"][number]>, title: string): boolean =>
    items.some(
        (item) =>
            item.part === "practice" &&
            item.state !== "revoked" &&
            (item.subject.includes(title) || (item.line?.vi ?? item.draftLine?.vi ?? "").includes(title)),
    )

/** The patterns fully Accepted whose experience the learner has not claimed yet. */
export const experienceClaimsOf = (
    read: MyExperienceView,
    patterns: LearnerProgress["practice"],
    claimText: (accepted: number) => string,
    claimBusy: string | undefined,
): ReadonlyArray<ExperienceClaimView> =>
    (patterns?.patterns ?? [])
        .filter((pattern) => pattern.problemCount > 0 && pattern.acceptedCount >= pattern.problemCount)
        .filter((pattern) => !isPatternClaimed(read.items, pattern.title))
        .map((pattern) => ({
            patternId: pattern.patternId,
            title: pattern.title,
            description: claimText(pattern.acceptedCount),
            isBusy: claimBusy === pattern.patternId,
        }))

/** The line under the page title: the hiring gate while the learner is short of it. How many items stand in each state is on the tabs. */
export const experienceEventLineOf = (read: MyExperienceView, copy: ExperienceListCopy): string | undefined =>
    read.items.filter((item) => item.state === "verified").length < read.hiringMinVerified
        ? copy.hiringGate(read.hiringMinVerified)
        : undefined

/** The source a pattern to claim belongs to, whichever state tab is open. */
const CLAIM_SOURCE: ExperienceSource = "practice"

/** The claims a tab and a source show: a pattern to claim is a row with no state yet, so it stands under "all" and its own source, and under no state tab. */
export const claimsIn = <T>(claims: ReadonlyArray<T>, tab: string, source: string): ReadonlyArray<T> =>
    tab === "all" && (source === "all" || source === CLAIM_SOURCE) ? claims : []

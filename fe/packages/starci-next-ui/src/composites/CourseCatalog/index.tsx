"use client"

import { Grid, SearchField, Section, Stack } from "@starci/grammar/common"
import {
    KnowledgeLanes,
    type KnowledgeCluster,
    type KnowledgeKind,
    type KnowledgeLanesItem,
    type KnowledgeLanesWords,
    type KnowledgeLink,
} from "@starci/grammar/core/ext/graph"
import { ArtImage, type ArtAsset } from "../../leaves/Art"
import { LockGlyph, numberLeading } from "../../leaves/Icon"

/** The two views of the catalog (owner 2026-11-29, "chia tabs"): the lessons that exist, grouped by cluster, and the whole concept map. */
export type CourseCatalogTab = "lessons" | "map"

/**
 * Where the learner stands on a lesson's lab (owner 2026-11-29), as the `courses` door stores it: not started (no run yet), in progress
 * (`passed` of `total` cases green) or done (every case green).
 */
export type CourseCatalogProgressView = {
    readonly state: "notStarted" | "inProgress" | "done"
    /** The cases green on their newest run. */
    readonly passed: number
    /** Every case of the lab. */
    readonly total: number
}

/** One lesson of the catalog as a row: its number in the teaching order, its title, what to learn first, its progress and where it opens. */
export type CourseCatalogLessonView = {
    readonly id: string
    /** The lesson's place in the concept graph's teaching order, through the whole catalog (1-based): the number on its round tile. */
    readonly position: number
    /** The concept's English name, the same on the catalog and on every page of the lesson (essentials rule 9). */
    readonly title: string
    /** The one sentence of what the concept does (lessons.md §1), the row's caption; undefined when the record has none. */
    readonly description: string | undefined
    /** The English names of the concepts to learn first (the graph's `requires`), in teaching order; empty for a first lesson. */
    readonly requires: ReadonlyArray<string>
    /** The learner's progress on the lab; undefined while the lesson has no lab yet. */
    readonly progress: CourseCatalogProgressView | undefined
    /** Where the lesson opens; undefined while the lesson has no lab yet. */
    readonly href: string | undefined
}

/**
 * One cluster of the concept graph that holds lessons, as one list section: its English name, whether its lessons are free, and its lessons
 * in teaching order. The last group, for lessons the graph does not place, has no flag (`free` undefined) and is titled by the app.
 */
export type CourseCatalogGroupView = {
    readonly id: string
    /** The cluster's English name (essentials rule 9), or the app's "Other" for the lessons the graph does not place. */
    readonly title: string
    /** True when the cluster's lessons need no Premium, false when they do; undefined for the "Other" group. */
    readonly free: boolean | undefined
    /**
     * The cluster's category picture (owner 2026-11-29, a picture at the head of every group), the statics base it is served from and what it says
     * (the cluster's English name); undefined for a cluster without one and for the "Other" group, whose section is drawn without a picture.
     */
    readonly art: CourseCatalogGroupArt | undefined
    readonly lessons: ReadonlyArray<CourseCatalogLessonView>
}

/** A category picture as a group carries it: the asset (`categoryArt`), the public statics base (`NEXT_PUBLIC_STATICS_URL`) and its alt. */
export type CourseCatalogGroupArt = {
    readonly asset: ArtAsset
    readonly base: string
    readonly alt: string
}

/** The concept map: the graph's clusters as lanes, one item per concept and one directed link per `requires` edge. */
export type CourseCatalogRoadmapView = {
    readonly clusters: ReadonlyArray<KnowledgeCluster>
    readonly items: ReadonlyArray<KnowledgeLanesItem>
    readonly links: ReadonlyArray<KnowledgeLink>
}

/** The words of the concept map, all the app's (the Grammar lanes have none of their own). */
export type CourseCatalogMapLabels = {
    /** Names the map for assistive technology. */
    readonly label: string
    readonly words: KnowledgeLanesWords
    readonly kindLabels: Readonly<Partial<Record<KnowledgeKind, string>>>
    /** What the map says when the graph holds no concept. */
    readonly emptyLabel: string
}

/** The words of the search bar above both views. */
export type CourseCatalogSearchLabels = {
    /** The field's accessible name (drawn hidden: the placeholder says the same). */
    readonly label: string
    readonly placeholder: string
    /** The clear button's accessible name. */
    readonly clear: string
    /** What the lessons view says when the query matches no lesson. */
    readonly noMatch: string
}

/** The words of the catalog. */
export type CourseCatalogLabels = {
    /** Names the catalog region (the search bar and the view under it) for assistive technology. */
    readonly catalogLabel: string
    /** What the lesson list says when no lesson exists yet. */
    readonly lessonsEmpty: string
    /** The mark of a lesson that is not published yet. */
    readonly soon: string
    /** The name of the lesson list, for a screen reader (the list shown while loading or with no match). */
    readonly listLabel: string
    /** The line under a lesson that names what to learn first ("Learn first: A, B"). */
    readonly requires: (names: string) => string
    /** The line under the list that counts the concepts the map holds beyond the lessons. */
    readonly moreOnMap: (count: number) => string
    /** The command of that line: it opens the map. */
    readonly seeMap: string
    /** The chip of a cluster whose lessons are free, and of one whose lessons need Premium. */
    readonly free: string
    readonly premium: string
    /** The progress badges: not started, in progress, done. */
    readonly progress: Readonly<Record<CourseCatalogProgressView["state"], string>>
    /** The value of an in-progress row: "2/5 cases". */
    readonly progressCases: (passed: number, total: number) => string
    readonly search: CourseCatalogSearchLabels
    readonly map: CourseCatalogMapLabels
}

/** What the catalog needs. */
type CourseCatalogProps = {
    /** The view on screen; the page header's tabs switch it. */
    readonly tab: CourseCatalogTab
    readonly roadmap: CourseCatalogRoadmapView
    /** The lessons that match the query, by cluster in the graph's drawing order (a cluster with no match is left out). */
    readonly groups: ReadonlyArray<CourseCatalogGroupView>
    readonly labels: CourseCatalogLabels
    /** The search query (controlled, kept across the tabs). */
    readonly query: string
    readonly onQueryChange: (query: string) => void
    /** The concept selected on the map (controlled, so the page can open the map on one concept). */
    readonly selectedId: string | undefined
    readonly onSelect: (id: string | undefined) => void
    /** Switches to the map (the lessons view's "see the map" command). */
    readonly onShowMap: () => void
    /** True while the catalog or the graph is read: the map draws its skeleton with no text, the list its placeholder rows. */
    readonly isLoading?: boolean
    /** Opens the lesson of a ready concept (the Grammar never calls it for a disabled one). */
    readonly onOpen: (id: string) => void
}

/** The tone of each progress badge: muted before the first run, info while working, success once every case is green. */
const PROGRESS_TONE = { notStarted: "muted", inProgress: "info", done: "success" } as const

/**
 * One row: its number on the round 20 tile (Grammar's `leading: { step }`, lessons.md §7 and DNA-COMMON-ICON-TILE-SIZE-BY-ROLE: a number
 * is always the round 20 IconTile, a pressable row included), the English title, the description, what to learn first, and its progress as
 * the one badge ("Not started" / "In progress" / "Done"; the section names the cluster, so the row no longer does), an in-progress row also
 * saying "passed/total cases" as its value. A lesson with no lab yet leads with the lock, carries the "soon" badge and opens nothing.
 */
const itemOf = (lesson: CourseCatalogLessonView, labels: CourseCatalogLabels) => {
    const words = {
        id: lesson.id,
        title: lesson.title,
        ...(lesson.description === undefined ? {} : { description: lesson.description }),
        ...(lesson.requires.length === 0 ? {} : { detail: labels.requires(lesson.requires.join(", ")) }),
    }
    if (lesson.href === undefined) {
        return { ...words, leading: { icon: LockGlyph }, badges: [{ label: labels.soon, tone: "muted" as const }] as const }
    }
    const progress = lesson.progress
    return {
        ...words,
        leading: numberLeading(lesson.position),
        ...(progress === undefined
            ? {}
            : { badges: [{ label: labels.progress[progress.state], tone: PROGRESS_TONE[progress.state] }] as const }),
        ...(progress?.state === "inProgress" ? { value: labels.progressCases(progress.passed, progress.total) } : {}),
        href: lesson.href,
    }
}

/** The widest a category picture draws beside its section, in pixels: a 16:9 thumbnail (192 by 108) that never outweighs the list. */
const GROUP_ART_WIDTH = 192

/** What {@link LessonGroup} draws: one group of the lessons view and the catalog's words. */
type LessonGroupProps = {
    readonly group: CourseCatalogGroupView
    readonly labels: CourseCatalogLabels
}

/**
 * One cluster's list section: its head (the English name, the count and the Free or Premium chip) over its rows. A cluster with a picture
 * stands beside it as a compact Grammar `main-rail` (the picture in the leading compact rail, capped at {@link GROUP_ART_WIDTH}); once the
 * catalog is too narrow for two tracks the rail goes first, so on a phone the picture sits above the head. Without a picture the section is
 * drawn alone, as before. The search filter drops a whole group, so a hidden section hides its picture too.
 */
const LessonGroup = (props: LessonGroupProps) => {
    const { group, labels } = props
    const section = (
        <Section
            kind="list"
            title={group.title}
            count={group.lessons.length}
            {...(group.free === undefined ? {} : { fact: group.free ? labels.free : labels.premium })}
            empty={labels.search.noMatch}
            items={group.lessons.map((lesson) => itemOf(lesson, labels))}
        />
    )
    return group.art === undefined ? (
        section
    ) : (
        <Grid
            kind="main-rail"
            primary={section}
            rail={<ArtImage asset={group.art.asset} base={group.art.base} alt={group.art.alt} maxWidth={GROUP_ART_WIDTH} />}
            railWidth="compact"
            railPosition="leading"
            collapsedOrder="rail-first"
            align="start"
        />
    )
}

/** The lessons view: one list section per cluster that holds a matching lesson, then the line that opens the map. */
const LessonGroups = (props: CourseCatalogProps) => {
    const isLoading = props.isLoading === true
    const labels = props.labels
    const coming = props.roadmap.items.filter((item) => item.number === undefined).length
    const searching = props.query.trim() !== ""
    const groups = props.groups.filter((group) => group.lessons.length > 0)
    return (
        <Stack gap="section">
            {isLoading || groups.length === 0 ? (
                // While loading, the placeholder rows; with nothing to show, the list's own empty line (no lesson yet, or no match).
                <Section
                    kind="list"
                    ariaLabel={labels.listLabel}
                    isLoading={isLoading}
                    empty={searching ? labels.search.noMatch : labels.lessonsEmpty}
                    items={props.groups.flatMap((group) => group.lessons.map((lesson) => itemOf(lesson, labels)))}
                />
            ) : (
                groups.map((group) => <LessonGroup key={group.id} group={group} labels={labels} />)
            )}
            {isLoading || coming === 0 || searching ? null : (
                <Section
                    kind="list"
                    ariaLabel={labels.moreOnMap(coming)}
                    empty={labels.lessonsEmpty}
                    items={[
                        {
                            id: "more-on-map",
                            title: labels.moreOnMap(coming),
                            action: { label: labels.seeMap, press: props.onShowMap, endArrow: true },
                            actionPlacement: "end",
                        },
                    ]}
                />
            )}
        </Stack>
    )
}

/**
 * The Essentials catalog (owner 2026-11-29, "chia tabs" and "phải có thanh search"): one search bar (Grammar `SearchField` as the region's
 * `filter`), the query kept across the tabs, over one of the two views:
 * - `lessons` (the default): the lessons by cluster, one list per cluster in the graph's drawing order, titled with its English name, its
 *   count and its Free or Premium chip, its category picture beside the head when the cluster has one; each row with what to learn first and the learner's progress; a last line counts the concepts still
 *   to come and opens the map (hidden while searching);
 * - `map`: the whole concept graph as Grammar's `KnowledgeLanes`, a lane per cluster and a column per learning step, a ready concept
 *   opening its lesson; the query selects its first matching concept (the page sets `selectedId`).
 */
export const CourseCatalog = (props: CourseCatalogProps) => {
    const isLoading = props.isLoading === true
    const map = props.labels.map
    const search = props.labels.search
    return (
        <Section
            ariaLabel={props.labels.catalogLabel}
            isLoading={isLoading}
            filter={
                <SearchField
                    label={search.label}
                    isLabelHidden
                    placeholder={search.placeholder}
                    value={props.query}
                    onValueChange={props.onQueryChange}
                    onClear={() => props.onQueryChange("")}
                    clearLabel={search.clear}
                    isLoading={isLoading}
                />
            }
        >
            {props.tab === "map" ? (
                <KnowledgeLanes
                    label={map.label}
                    clusters={props.roadmap.clusters}
                    items={props.roadmap.items}
                    links={props.roadmap.links}
                    words={map.words}
                    kindLabels={map.kindLabels}
                    emptyLabel={map.emptyLabel}
                    isLoading={isLoading}
                    onOpen={props.onOpen}
                    {...(props.selectedId === undefined ? {} : { selectedId: props.selectedId })}
                    onSelect={props.onSelect}
                />
            ) : (
                <LessonGroups {...props} />
            )}
        </Section>
    )
}

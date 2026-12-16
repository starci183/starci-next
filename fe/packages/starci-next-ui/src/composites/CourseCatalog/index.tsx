import { Grid, SearchField, Section, Stack } from "@starci/grammar/common"
import { KnowledgeLanes } from "@starci/grammar/core/ext/graph"
import { ArtImage } from "../../leaves/Art"
import { itemOf } from "./items"
import type {
    CourseCatalogGroupView,
    CourseCatalogLabels,
    CourseCatalogRoadmapView,
    CourseCatalogTab,
} from "./types"

export type {
    CourseCatalogGroupArt,
    CourseCatalogGroupView,
    CourseCatalogLabels,
    CourseCatalogLessonView,
    CourseCatalogMapLabels,
    CourseCatalogProgressView,
    CourseCatalogRoadmapView,
    CourseCatalogSearchLabels,
    CourseCatalogTab,
} from "./types"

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

/** The widest a category picture draws beside its section, in pixels. */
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

type LessonGroupsProps = Pick<
    CourseCatalogProps,
    "roadmap" | "groups" | "labels" | "query" | "onShowMap" | "isLoading"
>

/** The lessons view: one list section per cluster that holds a matching lesson, then the line that opens the map. */
const LessonGroups = (props: LessonGroupsProps) => {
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
 * The Essentials catalog: one search bar (Grammar `SearchField` as the region's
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
    const selected = props.selectedId === undefined ? {} : { selectedId: props.selectedId }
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
                    {...selected}
                    onSelect={props.onSelect}
                />
            ) : (
                <LessonGroups
                    roadmap={props.roadmap}
                    groups={props.groups}
                    labels={props.labels}
                    query={props.query}
                    onShowMap={props.onShowMap}
                    isLoading={isLoading}
                />
            )}
        </Section>
    )
}

"use client"

import { Section, Stack } from "@starci/grammar/common"
import {
    KnowledgeLanes,
    type KnowledgeCluster,
    type KnowledgeKind,
    type KnowledgeLanesItem,
    type KnowledgeLanesWords,
    type KnowledgeLink,
} from "@starci/grammar/core/ext/graph"
import { LockGlyph, numberLeading } from "../../leaves/Icon"

/** The two views of the catalog (owner 2026-11-29, "chia tabs"): the lessons that exist, in teaching order, and the whole concept map. */
export type CourseCatalogTab = "lessons" | "map"

/** One lesson of the catalog as a row: its number in the teaching order, its title, its cluster, what to learn first and where it opens. */
export type CourseCatalogLessonView = {
    readonly id: string
    /** The lesson's place in the concept graph's teaching order, through the whole catalog (1-based): the number on its round tile. */
    readonly position: number
    /** The concept's English name, the same on the catalog and on every page of the lesson (essentials rule 9). */
    readonly title: string
    /** The one sentence of what the concept does (lessons.md §1), the row's caption; undefined when the record has none. */
    readonly description: string | undefined
    /** The English name of the cluster the lesson stands in, the row's badge; undefined when the graph does not place it. */
    readonly cluster: string | undefined
    /** The English names of the concepts to learn first (the graph's `requires`), in teaching order; empty for a first lesson. */
    readonly requires: ReadonlyArray<string>
    /** Where the lesson opens; undefined while the lesson has no lab yet. */
    readonly href: string | undefined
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

/** The words of the catalog. */
export type CourseCatalogLabels = {
    /** What the lesson list says when no lesson exists yet. */
    readonly lessonsEmpty: string
    /** The mark of a lesson that is not published yet. */
    readonly soon: string
    /** The name of the lesson list, for a screen reader. */
    readonly listLabel: string
    /** The line under a lesson that names what to learn first ("Learn first: A, B"). */
    readonly requires: (names: string) => string
    /** The line under the list that counts the concepts the map holds beyond the lessons. */
    readonly moreOnMap: (count: number) => string
    /** The command of that line: it opens the map. */
    readonly seeMap: string
    readonly map: CourseCatalogMapLabels
}

/** What the catalog needs. */
type CourseCatalogProps = {
    /** The view on screen; the page header's tabs switch it. */
    readonly tab: CourseCatalogTab
    readonly roadmap: CourseCatalogRoadmapView
    readonly lessons: ReadonlyArray<CourseCatalogLessonView>
    readonly labels: CourseCatalogLabels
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

/**
 * One row: its number on the round 20 tile (Grammar's `leading: { step }`, lessons.md §7 and DNA-COMMON-ICON-TILE-SIZE-BY-ROLE: a number
 * is always the round 20 IconTile, a pressable row included), the English title, the cluster as its badge, the description, and under it
 * what to learn first. A lesson with no lab yet leads with the lock, carries the "soon" badge and opens nothing.
 */
const itemOf = (lesson: CourseCatalogLessonView, labels: CourseCatalogLabels) => {
    const cluster = lesson.cluster === undefined ? [] : [{ label: lesson.cluster }]
    const words = {
        id: lesson.id,
        title: lesson.title,
        ...(lesson.description === undefined ? {} : { description: lesson.description }),
        ...(lesson.requires.length === 0 ? {} : { detail: labels.requires(lesson.requires.join(", ")) }),
    }
    if (lesson.href === undefined) {
        const soon = { label: labels.soon, tone: "muted" as const }
        return { ...words, leading: { icon: LockGlyph }, badges: cluster.length === 0 ? ([soon] as const) : ([cluster[0]!, soon] as const) }
    }
    return {
        ...words,
        leading: numberLeading(lesson.position),
        ...(cluster.length === 0 ? {} : { badges: [cluster[0]!] as const }),
        href: lesson.href,
    }
}

/**
 * The Essentials catalog (owner 2026-11-29, "chia tabs"), one of its two views at a time:
 * - `lessons` (the default): the lessons that exist, one list in teaching order, each row with its cluster and what to learn first, and a
 *   last line that counts the concepts still to come and opens the map;
 * - `map`: the whole concept graph as Grammar's `KnowledgeLanes`, a lane per cluster and a column per learning step, a ready concept
 *   opening its lesson.
 */
export const CourseCatalog = (props: CourseCatalogProps) => {
    const isLoading = props.isLoading === true
    const map = props.labels.map
    if (props.tab === "map") {
        return (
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
        )
    }
    const coming = props.roadmap.items.filter((item) => item.number === undefined).length
    return (
        <Stack gap="section">
            <Section
                kind="list"
                ariaLabel={props.labels.listLabel}
                isLoading={isLoading}
                empty={props.labels.lessonsEmpty}
                items={props.lessons.map((lesson) => itemOf(lesson, props.labels))}
            />
            {isLoading || coming === 0 ? null : (
                <Section
                    kind="list"
                    ariaLabel={props.labels.moreOnMap(coming)}
                    empty={props.labels.lessonsEmpty}
                    items={[
                        {
                            id: "more-on-map",
                            title: props.labels.moreOnMap(coming),
                            action: { label: props.labels.seeMap, press: props.onShowMap, endArrow: true },
                            actionPlacement: "end",
                        },
                    ]}
                />
            )}
        </Stack>
    )
}

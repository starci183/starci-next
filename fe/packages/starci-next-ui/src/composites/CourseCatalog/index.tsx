"use client"

import { Section, Stack } from "@starci/grammar/common"
import {
    KnowledgeMap,
    type KnowledgeCluster,
    type KnowledgeItem,
    type KnowledgeKind,
    type KnowledgeLegendItem,
    type KnowledgeLink,
    type KnowledgeState,
    type KnowledgeZoomLabels,
} from "@starci/grammar/core/ext/graph"
import { LockGlyph, numberLeading } from "../../leaves/Icon"
import { MAP_FRAME_CLASS_NAME } from "./classNames"

/** One lesson of the catalog as a row: its number in the teaching order, its title, its one-line description and where it opens. */
export type CourseCatalogLessonView = {
    readonly id: string
    /** The lesson's place in the concept graph's teaching order, through the whole catalog (1-based): the number on its round tile. */
    readonly position: number
    /** The concept's English name, the same on the catalog and on every page of the lesson (essentials rule 9). */
    readonly title: string
    /** The concept's English name as the course words it; a badge only when it says something the title does not. */
    readonly englishName: string
    /** The one sentence of what the concept does (lessons.md §1), the row's caption; undefined when the record has none. */
    readonly description: string | undefined
    /** Where the lesson opens; undefined while the lesson has no lab yet. */
    readonly href: string | undefined
}

/** One cluster of the concept graph that holds lessons: its name in the reader's language and its lessons in teaching order. */
export type CourseCatalogGroupView = {
    readonly id: string
    readonly name: string
    readonly lessons: ReadonlyArray<CourseCatalogLessonView>
}

/** The bubble roadmap: the graph's clusters, one bubble per concept and one directed line per `requires` edge. */
export type CourseCatalogRoadmapView = {
    readonly clusters: ReadonlyArray<KnowledgeCluster>
    readonly items: ReadonlyArray<KnowledgeItem>
    readonly links: ReadonlyArray<KnowledgeLink>
}

/** The words of the bubble roadmap, all the app's (the Grammar map has none of its own). */
export type CourseCatalogMapLabels = {
    /** Names the map for assistive technology. */
    readonly label: string
    readonly zoomLabels: KnowledgeZoomLabels
    readonly kindLabels: Readonly<Partial<Record<KnowledgeKind, string>>>
    readonly stateLabels: Readonly<Partial<Record<KnowledgeState, string>>>
    readonly legend: ReadonlyArray<KnowledgeLegendItem>
    /** What the map says when the graph holds no bubble. */
    readonly emptyLabel: string
}

/** The words of the catalog. */
export type CourseCatalogLabels = {
    /** What the lesson list says when no cluster holds a lesson yet. */
    readonly lessonsEmpty: string
    /** The mark of a lesson that is not published yet. */
    readonly soon: string
    /** The name of the lesson list when no cluster heads it, for a screen reader. */
    readonly listLabel: string
    readonly map: CourseCatalogMapLabels
}

/** What the catalog needs. */
type CourseCatalogProps = {
    readonly roadmap: CourseCatalogRoadmapView
    readonly groups: ReadonlyArray<CourseCatalogGroupView>
    readonly labels: CourseCatalogLabels
    /** True while the catalog or the graph is read: the map draws its skeleton with no text, the lists their placeholder rows. */
    readonly isLoading?: boolean
    /** Opens the lesson of a ready bubble (the Grammar never calls it for a disabled one). */
    readonly onOpen: (id: string) => void
}

/** The same words, read without case or the spaces around them. */
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * One row: its number on the round 20 tile (Grammar's `leading: { step }`, lessons.md §7 and DNA-COMMON-ICON-TILE-SIZE-BY-ROLE: a number
 * is always the round 20 IconTile, a pressable row included), the English title, the English name as a badge only when it differs from the
 * title (it now never does, titles being the concept's English name), and the description. A lesson with no lab yet leads with the lock,
 * carries the "soon" badge and opens nothing.
 */
const itemOf = (lesson: CourseCatalogLessonView, labels: CourseCatalogLabels) => {
    const english = lesson.englishName === "" || same(lesson.englishName, lesson.title) ? [] : [{ label: lesson.englishName }]
    const words = { id: lesson.id, title: lesson.title, ...(lesson.description === undefined ? {} : { description: lesson.description }) }
    if (lesson.href === undefined) {
        const soon = { label: labels.soon, tone: "muted" as const }
        return { ...words, leading: { icon: LockGlyph }, badges: english.length === 0 ? ([soon] as const) : ([english[0]!, soon] as const) }
    }
    return {
        ...words,
        leading: numberLeading(lesson.position),
        ...(english.length === 0 ? {} : { badges: [english[0]!] as const }),
        href: lesson.href,
    }
}

/**
 * The Essentials catalog (owner 2026-11-29, "phương án A"): the bubble roadmap of the concept graph on top, every concept a bubble in its
 * cluster with an arrow from what it requires, a ready one opening its lesson; under it the lessons that exist, one list Section per
 * cluster in the clusters' order, headed by the cluster's name and its count. A cluster with no lesson lives on the map only.
 */
export const CourseCatalog = (props: CourseCatalogProps) => {
    const isLoading = props.isLoading === true
    const map = props.labels.map
    return (
        <Stack gap="region">
            <div className={MAP_FRAME_CLASS_NAME}>
                <KnowledgeMap
                    label={map.label}
                    clusters={props.roadmap.clusters}
                    items={props.roadmap.items}
                    links={props.roadmap.links}
                    legend={map.legend}
                    zoomLabels={map.zoomLabels}
                    kindLabels={map.kindLabels}
                    stateLabels={map.stateLabels}
                    emptyLabel={map.emptyLabel}
                    isLoading={isLoading}
                    onOpen={props.onOpen}
                    showNames
                    linesOn="focus"
                />
            </div>
            {props.groups.length === 0 ? (
                <Section
                    kind="list"
                    ariaLabel={props.labels.listLabel}
                    isLoading={isLoading}
                    empty={props.labels.lessonsEmpty}
                    items={[]}
                />
            ) : (
                props.groups.map((group) => (
                    <Section
                        key={group.id}
                        kind="list"
                        title={group.name}
                        count={group.lessons.length}
                        headingLevel={2}
                        isLoading={isLoading}
                        empty={props.labels.lessonsEmpty}
                        items={group.lessons.map((lesson) => itemOf(lesson, props.labels))}
                    />
                ))
            )}
        </Stack>
    )
}

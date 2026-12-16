import type {
    KnowledgeCluster,
    KnowledgeKind,
    KnowledgeLanesItem,
    KnowledgeLanesWords,
    KnowledgeLink,
} from "@starci/grammar/core/ext/graph"
import type { ArtAsset } from "../../leaves/Art"

/** The two views of the catalog: the lessons grouped by cluster, and the whole concept map. */
export type CourseCatalogTab = "lessons" | "map"

/** Where the learner stands on a lesson's lab. */
export type CourseCatalogProgressView = {
    readonly state: "notStarted" | "inProgress" | "done"
    readonly passed: number
    readonly total: number
}

/** One lesson of the catalog as a row. */
export type CourseCatalogLessonView = {
    readonly id: string
    readonly position: number
    readonly title: string
    readonly description: string | undefined
    readonly requires: ReadonlyArray<string>
    readonly progress: CourseCatalogProgressView | undefined
    readonly href: string | undefined
}

/** A category picture as a group carries it. */
export type CourseCatalogGroupArt = {
    readonly asset: ArtAsset
    readonly base: string
    readonly alt: string
}

/** One cluster of the concept graph that holds lessons, as one list section. */
export type CourseCatalogGroupView = {
    readonly id: string
    readonly title: string
    readonly free: boolean | undefined
    readonly art: CourseCatalogGroupArt | undefined
    readonly lessons: ReadonlyArray<CourseCatalogLessonView>
}

/** The concept map: clusters as lanes, items, and directed links. */
export type CourseCatalogRoadmapView = {
    readonly clusters: ReadonlyArray<KnowledgeCluster>
    readonly items: ReadonlyArray<KnowledgeLanesItem>
    readonly links: ReadonlyArray<KnowledgeLink>
}

/** The words of the concept map. */
export type CourseCatalogMapLabels = {
    readonly label: string
    readonly words: KnowledgeLanesWords
    readonly kindLabels: Readonly<Partial<Record<KnowledgeKind, string>>>
    readonly emptyLabel: string
}

/** The words of the search bar above both views. */
export type CourseCatalogSearchLabels = {
    readonly label: string
    readonly placeholder: string
    readonly clear: string
    readonly noMatch: string
}

/** The words of the catalog. */
export type CourseCatalogLabels = {
    readonly catalogLabel: string
    readonly lessonsEmpty: string
    readonly soon: string
    readonly listLabel: string
    readonly requires: (names: string) => string
    readonly moreOnMap: (count: number) => string
    readonly seeMap: string
    readonly free: string
    readonly premium: string
    readonly progress: Readonly<Record<CourseCatalogProgressView["state"], string>>
    readonly progressCases: (passed: number, total: number) => string
    readonly search: CourseCatalogSearchLabels
    readonly map: CourseCatalogMapLabels
}

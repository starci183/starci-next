import { EmptyNotice, Section } from "@starci/grammar/common"
import { EssentialsGlyph } from "../../leaves/Icon"
import { itemOf } from "./items"
import type { CourseCatalogGroupView, CourseCatalogLabels } from "./types"

/** What {@link Unlisted} draws from. */
type UnlistedProps = {
    readonly groups: ReadonlyArray<CourseCatalogGroupView>
    readonly labels: CourseCatalogLabels
    readonly query: string
    readonly onQueryChange: (query: string) => void
    readonly isLoading?: boolean
}

/**
 * No lesson group to draw: the placeholder rows while loading; a search that matched nothing offers to clear it; a catalog with no
 * lesson says so under the subject's own icon.
 */
export const Unlisted = (props: UnlistedProps) => {
    const labels = props.labels
    if (props.isLoading === true) {
        const rows = props.groups.flatMap((group) => group.lessons.map((lesson) => itemOf(lesson, labels)))
        return <Section kind="list" ariaLabel={labels.listLabel} isLoading empty={labels.lessonsEmpty} items={rows} />
    }
    if (props.query.trim() === "") return <EmptyNotice message={labels.lessonsEmpty} media={{ icon: EssentialsGlyph }} />
    return (
        <EmptyNotice
            mark="none"
            message={labels.search.noMatch}
            actionLabel={labels.search.clear}
            actionVariant="border"
            onAction={() => props.onQueryChange("")}
        />
    )
}

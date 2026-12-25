import { Badge, ListBox, type BadgeTone } from "@starci/grammar/common"
import type { ReactNode } from "react"

/** One waiting item as the queue names it; a late one carries its wait as a toned chip. */
type ReviewQueueListRow = {
    readonly itemId: string
    readonly title: string
    readonly meta: string
    readonly sla: string
    readonly slaTone: BadgeTone
    readonly isSelected: boolean
}

/** Props for {@link ReviewQueueList}. */
type ReviewQueueListProps = {
    readonly label: string
    readonly rows: ReadonlyArray<ReviewQueueListRow>
    readonly isLoading: boolean
    readonly emptyContent: ReactNode
    readonly onPick: (itemId: string) => void
}

/** The queue to pick from: a press opens the item beside the list. */
export const ReviewQueueList = (props: ReviewQueueListProps) => (
    <ListBox
        label={props.label}
        isLoading={props.isLoading}
        selectionMode="single"
        selectionIndicator="none"
        selectedIds={props.rows.filter((row) => row.isSelected).map((row) => row.itemId)}
        onSelectionChange={(ids) => {
            const picked = ids[0]
            if (picked !== undefined) props.onPick(picked)
        }}
        items={props.rows.map((row) => ({
            id: row.itemId,
            label: row.title,
            description: row.slaTone === "neutral" ? `${row.meta} · ${row.sla}` : row.meta,
            ...(row.slaTone === "neutral" ? {} : { meta: <Badge tone={row.slaTone}>{row.sla}</Badge> }),
        }))}
        emptyContent={props.emptyContent}
    />
)

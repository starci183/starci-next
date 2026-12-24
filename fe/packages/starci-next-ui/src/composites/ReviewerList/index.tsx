import { EmptyNotice, Section } from "@starci/grammar/common"
import { ProfileGlyph } from "../../leaves/Icon"

/** One appointed reviewer, already in words. */
type ReviewerListRow = { readonly id: string; readonly title: string; readonly meta: string }

/** The words of the list. */
type ReviewerListLabels = {
    readonly reviewersLabel: string
    readonly reviewersEmpty: string
    readonly endReviewer: string
}

/** The command of the empty list: its name and what it opens. */
type ReviewerListAppoint = { readonly label: string; readonly open: () => void }

/** What the list of reviewers draws. */
type ReviewerListProps = {
    readonly rows: ReadonlyArray<ReviewerListRow>
    readonly labels: ReviewerListLabels
    readonly isLoading: boolean
    /** Appoints the first reviewer, for a reader who may. */
    readonly appoint: ReviewerListAppoint | undefined
    /** Asks before this reviewer's appointment ends. */
    readonly onAskEnd: (id: string) => void
}

/** The reviewers, named by the selected view tab. The command that appoints one is the page's, or the notice's while there is nobody. */
export const ReviewerList = (props: ReviewerListProps) => (
    <Section
        kind="list"
        ariaLabel={props.labels.reviewersLabel}
        isLoading={props.isLoading}
        items={props.rows.map((row) => ({
            id: row.id,
            title: row.title,
            description: row.meta,
            action: {
                label: props.labels.endReviewer,
                variant: "danger" as const,
                press: () => props.onAskEnd(row.id),
            },
        }))}
        empty={
            <EmptyNotice
                media={{ icon: ProfileGlyph }}
                message={props.labels.reviewersEmpty}
                {...(props.appoint === undefined
                    ? {}
                    : { actionLabel: props.appoint.label, onAction: props.appoint.open })}
            />
        }
    />
)

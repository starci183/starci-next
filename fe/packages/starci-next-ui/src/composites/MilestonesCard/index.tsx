import { Progress, Section, Text, type ListRowData } from "@starci/grammar/common"
import type { MilestoneRowView } from "../ProjectAside/types"

/** What the milestones list needs: its rows, its label and the line of its empty state. */
type MilestonesCardProps = {
    readonly rows: ReadonlyArray<MilestoneRowView>
    readonly label: string
    readonly emptyLabel: string
    readonly isLoading: boolean
}

/** One milestone as a row: its place in the order and name, the proved count, its state and one place per concept; the whole row a link. */
const milestoneRowOf = (row: MilestoneRowView, index: number, label: string, isLoading: boolean): ListRowData => ({
    id: row.id,
    title: row.title,
    leading: { position: index + 1 },
    description: row.chip.state === undefined ? `${row.meta} · ${row.chip.label}` : row.meta,
    ...(row.chip.state === undefined ? {} : { badges: [{ label: row.chip.label, state: row.chip.state }] }),
    ...(row.conceptCount === 0
        ? {}
        : {
              detail: (
                  <Progress
                      label={label}
                      steps={{ total: row.conceptCount, completed: row.provedCount }}
                      isLoading={isLoading}
                  />
              ),
          }),
    ...(row.href === "" ? {} : { href: row.href }),
})

/** The milestones, in order, as one list whose rows open them. */
export const MilestonesCard = (props: MilestonesCardProps) => (
    <Section
        kind="list"
        title={props.label}
        headingLevel={2}
        count={props.rows.length}
        isLoading={props.isLoading}
        items={props.rows.map((row, index) => milestoneRowOf(row, index, props.label, props.isLoading))}
        empty={<Text tone="muted">{props.emptyLabel}</Text>}
    />
)

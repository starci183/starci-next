import { Grid, Section, SurfaceCard, Text } from "@starci/grammar/common"
import type { ChipView, ProbeLineView } from "../ProjectAside/types"

/** What the probes card needs: the probe rows, its label and the line of its empty state. */
type ProbesCardProps = {
    readonly rows: ReadonlyArray<ProbeLineView>
    readonly label: string
    readonly emptyLabel: string
    readonly isLoading: boolean
}

type GroundOf = { readonly groundTone?: "success" | "danger" }

/** The ground a probe tile takes: green for a pass, red for a fail, none otherwise. */
const groundOf = (chip: ChipView): GroundOf => {
    if (chip.tone === "success") return { groundTone: "success" }
    if (chip.tone === "warning") return { groundTone: "danger" }
    return {}
}

/** The probes of the last server run as one tile each, green or red. */
export const ProbesCard = (props: ProbesCardProps) => {
    if (props.rows.length === 0) {
        return (
            <Section title={props.label} headingLevel={2} count={0} isLoading={props.isLoading}>
                <Text tone="muted">{props.emptyLabel}</Text>
            </Section>
        )
    }
    const tiles = props.rows.map((probe) => ({
        id: probe.id,
        name: probe.text,
        badge: { label: probe.chip.label, tone: probe.chip.tone, isDot: true } as const,
        ground: groundOf(probe.chip),
    }))
    return (
        <Section title={props.label} headingLevel={2} count={props.rows.length} isLoading={props.isLoading}>
            <Grid kind="cards" columns={3}>
                {tiles.map((tile) => (
                    <SurfaceCard key={tile.id} kind="tile" name={tile.name} badge={tile.badge} {...tile.ground} />
                ))}
            </Grid>
        </Section>
    )
}

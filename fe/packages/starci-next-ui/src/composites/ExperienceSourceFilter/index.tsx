import { Select } from "@starci/grammar/common"

/** One source of the items with how many come from it. */
type ExperienceSourceOption = { readonly id: string; readonly label: string; readonly count: number }

/** Props for {@link ExperienceSourceFilter}. */
type ExperienceSourceFilterProps = {
    readonly label: string
    readonly sources: ReadonlyArray<ExperienceSourceOption>
    readonly source: string
    readonly isLoading: boolean
    readonly onSelect: (source: string) => void
}

/** The source filter of the experience items, in the list's filter row beside the state tabs. */
export const ExperienceSourceFilter = (props: ExperienceSourceFilterProps) => (
    <Select
        label={props.label}
        isLabelHidden
        appearance="compact"
        prefix={`${props.label}:`}
        isLoading={props.isLoading}
        value={props.source}
        onValueChange={(next) => props.onSelect(next ?? "all")}
        options={props.sources.map((source) => ({ id: source.id, label: `${source.label} (${source.count})` }))}
    />
)

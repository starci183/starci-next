import { Alert, EmptyNotice, Page, Stack, type PageHeaderContent } from "@starci/grammar/common"
import { IncidentGroups, SlotView, type IncidentGroupView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"
import { APP_ROUTES } from "@/modules/routes"

/** The incident list as it is drawn: how many incidents are ready and the topics with their lessons, every word resolved. */
export type IncidentsScreenView = {
    /** The count under the title; undefined while no incident is ready. */
    readonly count: string | undefined
    readonly groups: ReadonlyArray<IncidentGroupView>
}

/** The fake list with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const INCIDENTS_PLACEHOLDER: IncidentsScreenView = {
    count: "",
    groups: [
        {
            id: "placeholder",
            label: "",
            rows: [1, 2, 3].map((index) => ({
                id: `placeholder-${index}`,
                title: "",
                description: "",
                badge: "",
                badgeTone: "success" as const,
                href: "",
            })),
        },
    ],
}

/** The fixed words of the page. */
export type IncidentsLabels = {
    readonly title: string
    readonly description: string
    readonly runnerNote: string
    readonly empty: string
    readonly noneTitle: string
    readonly noneBody: string
    readonly noneAction: string
    readonly crumbLearn: string
    readonly trailLabel: string
}

/** Resolved view data for {@link IncidentsListBase}. */
export interface IncidentsListData {
    readonly slot: DataSlot<IncidentsScreenView>
    readonly placeholder: IncidentsScreenView
    readonly slotLabels: SlotLabels
    readonly labels: IncidentsLabels
}

/** Actions handled by {@link IncidentsListBase}. */
export interface IncidentsListHandlers {
    readonly retry: () => void
}

/** Props for {@link IncidentsListBase}. */
export type IncidentsListBaseProps = {
    readonly props: IncidentsListData
    readonly on: IncidentsListHandlers
}

/** The header of the page: the title, what it is and the count of the read as its meta. */
const headerOf = (labels: IncidentsLabels, meta: string | undefined): PageHeaderContent => ({
    title: labels.title,
    description: labels.description,
    breadcrumbs: {
        label: labels.trailLabel,
        items: [
            { id: "learn", label: labels.crumbLearn, href: APP_ROUTES.home },
            { id: "incidents", label: labels.title },
        ],
    },
    ...(meta === undefined ? {} : { meta }),
})

/** The read that failed or was refused: the whole page says it once, under the title. */
const Unread = (props: IncidentsListBaseProps) => {
    const { slot, slotLabels } = props.props
    if ("isForbidden" in slot) {
        return <EmptyNotice scope="page" isError reason="forbidden" message={slotLabels.forbidden} />
    }
    const reason = "isError" in slot ? slot.reason : undefined
    return (
        <EmptyNotice
            scope="page"
            isError
            {...(reason === undefined ? {} : { reason })}
            message={slotLabels.error}
            {...(slotLabels.errorDescription === undefined ? {} : { description: slotLabels.errorDescription })}
            {...(reason === "missing"
                ? {}
                : { actionLabel: slotLabels.retry, actionVariant: "border" as const, onAction: props.on.retry })}
        />
    )
}

/** What stands under the header: the failure, the empty page, or the topics of the read. */
const Body = (props: IncidentsListBaseProps) => {
    const { slot, placeholder, slotLabels, labels } = props.props
    if ("isError" in slot || "isForbidden" in slot) return <Unread props={props.props} on={props.on} />
    const way = { actionLabel: labels.noneAction, actionHref: APP_ROUTES.essentials }
    if ("isEmpty" in slot) {
        return <IncidentGroups groups={[]} emptyLabel={labels.empty} none={{ message: labels.empty, ...way }} />
    }
    return (
        <SlotView<IncidentsScreenView>
            slot={slot}
            placeholder={placeholder}
            labels={slotLabels}
            render={(view, loading) => (
                <Stack gap="region">
                    {view.groups.length === 0 ? null : (
                        <Alert kind="callout" tone="informative" title={labels.runnerNote} />
                    )}
                    <IncidentGroups
                        groups={view.groups}
                        emptyLabel={labels.empty}
                        none={{ message: labels.noneTitle, description: labels.noneBody, ...way }}
                        isLoading={loading}
                    />
                </Stack>
            )}
        />
    )
}

/**
 * Draws the incident list: the header with the count as its meta, then the written incidents grouped by topic. With none written the
 * whole page says so (the subject's icon, the words and the way to Essentials).
 */
export const IncidentsListBase = (props: IncidentsListBaseProps) => {
    const { slot, placeholder, labels } = props.props
    const { isLoading, header } = slotFrameOf(slot, placeholder, {
        header: (view) => headerOf(labels, view.count),
        headerFallback: headerOf(labels, undefined),
    })
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            <Body props={props.props} on={props.on} />
        </Page>
    )
}

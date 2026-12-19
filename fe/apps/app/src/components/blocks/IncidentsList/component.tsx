import {
    Button,
    Grid,
    Heading,
    Illustration,
    Page,
    Stack,
    StaticsProvider,
    Text,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { IncidentGroups, SlotView, type IncidentGroupView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"
import { APP_ROUTES } from "@/modules/routes"

/** The incident list as it is drawn: the facts under the title and the topics with their lessons, every word resolved. */
export type IncidentsScreenView = {
    readonly facts: ReadonlyArray<string>
    readonly groups: ReadonlyArray<IncidentGroupView>
}

/** The fake list with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const INCIDENTS_PLACEHOLDER: IncidentsScreenView = {
    facts: ["", ""],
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
                cta: "",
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
    readonly staticsBaseUrl: string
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

/** Props for {@link NoneYet}. */
interface NoneYetProps {
    readonly labels: IncidentsLabels
    readonly isLoading: boolean
}

/** The page when no incident is written yet: the words and the way on beside the picture, so the page has no dead space. */
const NoneYet = (props: NoneYetProps) => (
    <Grid
        kind="pair"
        leading={
            <Stack gap="region">
                <Stack gap="row">
                    <Heading level={2} scale="standard" isLoading={props.isLoading}>
                        {props.labels.noneTitle}
                    </Heading>
                    <Text as="p" tone="muted" isLoading={props.isLoading}>
                        {props.labels.noneBody}
                    </Text>
                </Stack>
                <Stack gap="row" align="start">
                    <Button variant="border" href={APP_ROUTES.essentials} isDisabled={props.isLoading}>
                        {props.labels.noneAction}
                    </Button>
                </Stack>
            </Stack>
        }
        trailing={
            <Illustration
                assetSlot="incidents.empty"
                staticsKey="illustrations/empty/essentials-empty.png"
                ratio="4:3"
                loading="eager"
                isLoading={props.isLoading}
            />
        }
    />
)

/** The header of the page: the title, what it is and the facts of the read as its meta. */
const headerOf = (labels: IncidentsLabels, meta: string | undefined): PageHeaderContent => ({
    title: labels.title,
    description: `${labels.description} ${labels.runnerNote}`,
    breadcrumbs: {
        label: labels.trailLabel,
        items: [
            { id: "learn", label: labels.crumbLearn, href: APP_ROUTES.home },
            { id: "incidents", label: labels.title },
        ],
    },
    ...(meta === undefined ? {} : { meta }),
})

/**
 * Draws the incident list: the header with the facts as its meta, then the written incidents grouped by topic. With none written the
 * whole page says so (the words, the way to Essentials and a picture).
 */
export const IncidentsListBase = (props: IncidentsListBaseProps) => {
    const { slot, placeholder, slotLabels, labels } = props.props
    const { isLoading, header } = slotFrameOf(slot, placeholder, {
        header: (view) => headerOf(labels, view.facts.join(" · ")),
        headerFallback: headerOf(labels, undefined),
    })
    return (
        <Page header={header} isLoading={isLoading}>
            <SlotView<IncidentsScreenView>
                slot={slot}
                placeholder={placeholder}
                labels={slotLabels}
                onRetry={props.on.retry}
                render={(view, loading) =>
                    view.groups.length === 0 ? (
                        <StaticsProvider baseUrl={props.props.staticsBaseUrl}>
                            <NoneYet labels={labels} isLoading={loading} />
                        </StaticsProvider>
                    ) : (
                        <IncidentGroups groups={view.groups} emptyLabel={labels.empty} isLoading={loading} />
                    )
                }
            />
        </Page>
    )
}

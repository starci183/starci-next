import { EmptyNotice, Page, Pane, PaneGrid, PaneSection, type PageHeaderContent } from "@starci/grammar/common"
import {
    CourseCatalog,
    EssentialsGlyph,
    SlotView,
    type CourseCatalogGroupView,
    type CourseCatalogLabels,
    type CourseCatalogRoadmapView,
    type CourseCatalogTab,
    type DataSlot,
    type SlotLabels,
} from "@starci-next/ui"
import { slotFrameOf } from "@/modules/types"

/** The catalog view rendered inside the slot: roadmap, lesson groups, and total count. */
export interface CourseCatalogView {
    readonly roadmap: CourseCatalogRoadmapView
    readonly groups: ReadonlyArray<CourseCatalogGroupView>
    readonly total: number
}

/** One page tab item on the Essentials catalog screen. */
export interface CourseCatalogTabItem {
    readonly id: CourseCatalogTab
    readonly label: string
}

/** Tab bar metadata for the Essentials catalog screen. */
export interface CourseCatalogTabs {
    readonly label: string
    readonly items: ReadonlyArray<CourseCatalogTabItem>
}

/** Resolved view data for {@link CourseCatalogBase}. */
export interface CourseCatalogData {
    readonly slot: DataSlot<CourseCatalogView>
    readonly slotLabels: SlotLabels
    readonly labels: CourseCatalogLabels
    readonly pageHeading: string
    readonly pageSub: string
    readonly errorText: string
    readonly forbidden: string
    readonly upgrade: string
    readonly signIn: string
    /** Under the empty notice: why the page is empty and what the learner can do meanwhile. */
    readonly emptyText: string
    readonly emptyAction: string
    readonly homeHref: string
    readonly isGuest: boolean
    readonly plansHref: string
    readonly signInHref: string
    readonly tabs: CourseCatalogTabs
    readonly tab: CourseCatalogTab
    readonly selectedId: string | undefined
    readonly query: string
}

/** Actions handled by {@link CourseCatalogBase}. */
export interface CourseCatalogHandlers {
    readonly retry: () => void
    readonly open: (nodeId: string) => void
    readonly selectTab: (tab: string) => void
    readonly select: (id: string | undefined) => void
    readonly search: (query: string) => void
}

/** Props for {@link CourseCatalogBase}: the resolved props and the actions of the screen. */
export interface CourseCatalogBaseProps {
    readonly props: CourseCatalogData
    readonly on: CourseCatalogHandlers
}

/** The placeholder of the first read: the map's skeleton (no concept) and three blank lesson rows in one group. */
const PLACEHOLDER: CourseCatalogView = {
    roadmap: { clusters: [], items: [], links: [] },
    groups: [
        {
            id: "placeholder",
            title: "",
            free: undefined,
            art: undefined,
            lessons: [1, 2, 3].map((n) => ({
                id: `lesson-${n}`,
                position: n,
                title: "",
                description: undefined,
                requires: [],
                progress: undefined,
                href: undefined,
            })),
        },
    ],
    total: 3,
}

/** The read that failed, was refused or is gone: the whole page says it once, under the title and the tabs. */
const Unread = (props: CourseCatalogBaseProps) => {
    const view = props.props
    if ("isForbidden" in view.slot) {
        return (
            <EmptyNotice
                scope="page"
                isError
                reason="forbidden"
                message={view.forbidden}
                actionLabel={view.isGuest ? view.signIn : view.upgrade}
                actionHref={view.isGuest ? view.signInHref : view.plansHref}
                actionEndArrow
            />
        )
    }
    const reason = "isError" in view.slot ? view.slot.reason : undefined
    return (
        <EmptyNotice
            scope="page"
            isError
            {...(reason === undefined ? {} : { reason })}
            message={view.slotLabels.error}
            description={view.errorText}
            {...(reason === "missing"
                ? {}
                : { actionLabel: view.slotLabels.retry, actionVariant: "border" as const, onAction: props.on.retry })}
        />
    )
}

/**
 * The Essentials page, two page tabs (owner 2026-11-29, "chia tabs") under one search bar: the lessons by cluster with the learner's
 * progress, each row linking to the pages of its lab, and the concept map in lanes. The lessons are a reading column on the page ground;
 * only the map is a working area, so only it takes a pane. A guest is asked to sign in; the catalog itself is free for any signed-in learner.
 */
export const CourseCatalogBase = (props: CourseCatalogBaseProps) => {
    const view = props.props
    const { isLoading } = slotFrameOf(view.slot, PLACEHOLDER)
    const header: PageHeaderContent = {
        breadcrumbs: "root",
        title: view.pageHeading,
        meta: view.pageSub,
        tabs: { label: view.tabs.label, items: view.tabs.items, selectedKey: view.tab, onSelect: props.on.selectTab },
    }
    const isUnread = "isError" in view.slot || "isForbidden" in view.slot
    const body = isUnread ? (
        <Unread props={view} on={props.on} />
    ) : (
        <SlotView<CourseCatalogView>
            slot={view.slot}
            placeholder={PLACEHOLDER}
            labels={view.slotLabels}
            emptyIconSource={EssentialsGlyph}
            emptyScope="page"
            emptyDescription={view.emptyText}
            emptyAction={{ label: view.emptyAction, href: view.homeHref }}
            render={(catalog, loading) => (
                <CourseCatalog
                    tab={view.tab}
                    roadmap={catalog.roadmap}
                    groups={catalog.groups}
                    labels={view.labels}
                    query={view.query}
                    onQueryChange={props.on.search}
                    selectedId={view.selectedId}
                    onSelect={props.on.select}
                    onShowMap={() => props.on.selectTab("map")}
                    isLoading={loading}
                    onOpen={props.on.open}
                />
            )}
        />
    )
    if (view.tab !== "map" || isUnread || "isEmpty" in view.slot) {
        return (
            <Page measure="reading" isLoading={isLoading} header={header}>
                {body}
            </Page>
        )
    }
    return (
        <Page chrome="panes" layout="workspace" isLoading={isLoading} header={header}>
            <PaneGrid
                label={view.pageHeading}
                areas={{ base: ["main"] }}
                columns={{ base: ["fill"] }}
                rows={{ base: ["fill"] }}
            >
                <Pane area="main">
                    <PaneSection gap="section">{body}</PaneSection>
                </Pane>
            </PaneGrid>
        </Page>
    )
}

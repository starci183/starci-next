import { Button, Page, Pane, PaneGrid, PaneSection } from "@starci/grammar/common"
import { CourseCatalog, SlotView } from "@starci-next/ui"
import type { CourseCatalogScreen, CourseCatalogView } from "@/hooks/courseCatalog"

/** Props for {@link CourseCatalogBase}: the resolved props and the actions of the screen. */
export type CourseCatalogBaseProps = {
    readonly props: CourseCatalogScreen["props"]
    readonly on: CourseCatalogScreen["on"]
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

/**
 * The Essentials page, two page tabs (owner 2026-11-29, "chia tabs") under one search bar: the lessons by cluster with the learner's
 * progress, each row linking to the pages of its lab, and the concept map in lanes. A guest is asked to sign in; the catalog itself is free for any signed-in learner.
 */
export const CourseCatalogBase = (props: CourseCatalogBaseProps) => {
    const view = props.props
    return (
        <SlotView<CourseCatalogView>
            slot={view.slot}
            placeholder={PLACEHOLDER}
            labels={view.slotLabels}
            errorDescription={view.errorText}
            forbiddenDescription={view.forbidden}
            forbiddenAction={
                <Button variant="primary" href={view.isGuest ? view.signInHref : view.plansHref}>
                    {view.isGuest ? view.signIn : view.upgrade}
                </Button>
            }
            onRetry={props.on.retry}
            render={(catalog, isLoading) => (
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
                    isLoading={isLoading}
                    onOpen={props.on.open}
                />
            )}
            frame={({ body, isLoading }) => (
                <Page
                    chrome="panes"
                    layout="workspace"
                    isLoading={isLoading}
                    header={{
                        breadcrumbs: "root",
                        title: view.pageHeading,
                        meta: view.pageSub,
                        tabs: { label: view.tabs.label, items: view.tabs.items, selectedKey: view.tab, onSelect: props.on.selectTab },
                    }}
                >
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
            )}
        />
    )
}

import { Button, Page, Pane, PaneGrid, PaneSection } from "@starci/grammar/common"
import { CourseCatalog, SlotView } from "@starci-next/ui"
import type { CourseCatalogScreen, CourseCatalogView } from "@/hooks/courseCatalog"

/** Props for {@link CourseCatalogBase}: the resolved props and the actions of the screen. */
export type CourseCatalogBaseProps = {
    readonly props: CourseCatalogScreen["props"]
    readonly on: CourseCatalogScreen["on"]
}

/** The placeholder of the first read: the map's skeleton (no bubble) over one group of three blank rows. */
const PLACEHOLDER: CourseCatalogView = {
    roadmap: { clusters: [], items: [], links: [] },
    groups: [
        {
            id: "group-placeholder",
            name: "",
            lessons: [1, 2, 3].map((n) => ({ id: `lesson-${n}`, position: n, title: "", englishName: "", description: undefined, href: undefined })),
        },
    ],
}

/**
 * The Essentials page: the bubble roadmap of the concept graph, then the lessons grouped by cluster, each row linking to the pages of its
 * lab. A guest is asked to sign in; the catalog itself is free for any signed-in learner.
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
                    roadmap={catalog.roadmap}
                    groups={catalog.groups}
                    labels={view.labels}
                    isLoading={isLoading}
                    onOpen={props.on.open}
                />
            )}
            frame={({ body, isLoading }) => (
                <Page
                    chrome="panes"
                    layout="workspace"
                    isLoading={isLoading}
                    header={{ breadcrumbs: "root", title: view.pageHeading, meta: view.pageSub }}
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

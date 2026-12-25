import {
    Button,
    EmptyNotice,
    Page,
    Section,
    Stack,
    Text,
    type ListRowData,
    type PageHeaderContent,
    type InlineStatusState,
} from "@starci/grammar/common"
import { PracticeGlyph, SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

interface PracticeProblemItem {
    readonly id: string
    readonly position: number
    readonly title: string
    readonly difficulty: string
    readonly tags: ReadonlyArray<string>
    readonly status: string
    readonly statusState: InlineStatusState | undefined
    readonly href: string
}

interface PracticeNextPatternView {
    readonly position: number
    readonly title: string
    readonly description: string
    readonly href: string
}

interface PracticePatternLabels {
    readonly breadcrumbs: string
    readonly catalog: string
    readonly introTitle: string
    readonly listTitle: string
    readonly listLabel: string
    readonly nextTitle: string
    readonly emptyTitle: string
    readonly emptyText: string
    readonly emptyAction: string
    readonly catalogHref: string
}

interface PracticePatternHeaderAction {
    readonly label: string
    readonly href: string
}

interface PracticePatternHeader {
    readonly title: string
    readonly meta: string
    readonly action: PracticePatternHeaderAction | null
    readonly crumb: string
}

interface PracticePatternData {
    readonly header: PracticePatternHeader
    readonly slot: DataSlot<ReadonlyArray<PracticeProblemItem>>
    readonly placeholder: ReadonlyArray<PracticeProblemItem>
    readonly slotLabels: SlotLabels
    readonly errorDescription: string
    readonly labels: PracticePatternLabels
    readonly intro: string
    readonly nextPattern: PracticeNextPatternView | null
}

interface PracticePatternHandlers {
    readonly retry: () => void
}

/** Props for {@link PracticePatternBase}: the resolved screen of one pattern. */
export interface PracticePatternBaseProps {
    readonly props: PracticePatternData
    readonly on: PracticePatternHandlers
}

interface ProblemListProps {
    readonly rows: ReadonlyArray<PracticeProblemItem>
    readonly labels: PracticePatternLabels
    readonly isLoading: boolean
}

interface NextPatternProps {
    readonly screen: PracticePatternData
    readonly isLoading: boolean
}

const rowOf = (item: PracticeProblemItem): ListRowData => ({
    id: item.id,
    title: item.title,
    leading: { position: item.position },
    href: item.href,
    ...(item.statusState === undefined ? {} : { badges: [{ label: item.status, state: item.statusState }] }),
    description: [item.difficulty, ...item.tags].join(" · "),
})

const ProblemList = (props: ProblemListProps) =>
    props.rows.length === 0 ? (
        <EmptyNotice
            media={{ icon: PracticeGlyph }}
            message={props.labels.emptyTitle}
            description={props.labels.emptyText}
            actionLabel={props.labels.emptyAction}
            actionHref={props.labels.catalogHref}
            actionEndArrow
        />
    ) : (
        <Section
            kind="list"
            title={props.labels.listTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={props.rows.map((item) => rowOf(item))}
            empty={null}
        />
    )

const NextPattern = (props: NextPatternProps) => {
    const { labels, nextPattern } = props.screen
    if (nextPattern === null) return null
    return (
        <Section
            kind="list"
            layout="settings"
            title={labels.nextTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={[
                {
                    id: "next-pattern",
                    title: nextPattern.title,
                    description: nextPattern.description,
                    leading: { position: nextPattern.position },
                    href: nextPattern.href,
                },
            ]}
            empty={null}
        />
    )
}

/** The read failed: the whole page says it once, with the way back to the list beside the retry. */
const Unread = (props: PracticePatternBaseProps) => {
    const { slot, slotLabels, labels, errorDescription } = props.props
    const reason = "isError" in slot ? slot.reason : undefined
    const back = { label: labels.emptyAction, href: labels.catalogHref }
    if (reason === "missing") {
        return (
            <EmptyNotice
                scope="page"
                isError
                reason={reason}
                message={slotLabels.error}
                description={errorDescription}
                secondary={back}
            />
        )
    }
    return (
        <EmptyNotice
            scope="page"
            isError
            {...(reason === undefined ? {} : { reason })}
            message={slotLabels.error}
            description={errorDescription}
            actionLabel={slotLabels.retry}
            actionVariant="border"
            onAction={props.on.retry}
            secondary={back}
        />
    )
}

/** Draws one pattern in one reading column: header with the accepted count, intro, problem list, then the pattern that follows. */
export const PracticePatternBase = (props: PracticePatternBaseProps) => {
    const { header, labels, intro, slot, slotLabels } = props.props
    const pageHeader: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        meta: header.meta === "" ? undefined : header.meta,
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [
                { id: "practice", label: header.crumb, href: labels.catalogHref },
                { id: "pattern", label: header.title },
            ],
        },
        ...(header.action === null
            ? {}
            : {
                  actions: (
                      <Button variant="primary" href={header.action.href} endArrow>
                          {header.action.label}
                      </Button>
                  ),
              }),
    }
    const fallback: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [{ id: "practice", label: header.crumb, href: labels.catalogHref }],
        },
    }
    const { isLoading, header: resolvedHeader } = slotFrameOf(props.props.slot, props.props.placeholder, {
        header: () => pageHeader,
        headerFallback: fallback,
    })
    return (
        <Page measure="reading" header={resolvedHeader} isLoading={isLoading}>
            {"isError" in slot ? (
                <Unread props={props.props} on={props.on} />
            ) : (
                <SlotView<ReadonlyArray<PracticeProblemItem>>
                    slot={slot}
                    placeholder={props.props.placeholder}
                    labels={slotLabels}
                    render={(rows, loading) => (
                        <Stack gap="region">
                            {intro === "" ? null : (
                                <Section title={labels.introTitle} headingLevel={2} isLoading={loading}>
                                    <Text as="p">{intro}</Text>
                                </Section>
                            )}
                            <ProblemList rows={rows} labels={labels} isLoading={loading} />
                            <NextPattern screen={props.props} isLoading={loading} />
                        </Stack>
                    )}
                />
            )}
        </Page>
    )
}

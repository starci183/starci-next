import {
    Accordion,
    Avatar,
    Button,
    Cluster,
    DescriptionList,
    Divider,
    EmptyNotice,
    Link,
    Page,
    Section,
    Stack,
    Tabs,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { ExperienceGlyph, NotFoundNotice, PublicCvShare, SlotView } from "@starci-next/ui"
import {
    slotFrameOf,
    type PublicCvBaseProps,
    type PublicCvLabels,
    type PublicCvLineView,
    type PublicCvScreenView,
} from "@/modules/types"

/** Placeholder view handed to SlotView while the public CV loads. */
export const PUBLIC_CV_PLACEHOLDER: PublicCvScreenView = {
    name: "\u00a0".repeat(16),
    avatarUrl: null,
    facts: "\u00a0".repeat(24),
    // Above zero, so the skeleton keeps the count and the figures a CV with lines draws.
    total: 1,
    figures: [1, 2, 3, 4].map((size) => ({ id: `figure-${size}`, term: "\u00a0".repeat(12), value: 0 })),
    sources: [],
    lines: [],
    hidden: 0,
    moreLabel: "",
    growNote: "",
    proofNote: "",
}

interface FiguresProps {
    readonly label: string
    readonly view: PublicCvScreenView
    readonly isLoading: boolean
}

interface SourceChipsProps {
    readonly labels: PublicCvLabels
    readonly view: PublicCvScreenView
    readonly source: string
    readonly onChooseSource: (source: string) => void
}

interface LinesSectionProps extends SourceChipsProps {
    readonly isLoading: boolean
    readonly onShowMore: () => void
}

interface WhySectionProps {
    readonly labels: PublicCvLabels
}

interface FootProps {
    readonly labels: PublicCvLabels
    readonly hasLines: boolean
}

const Figures = (props: FiguresProps) => (
    <Section
        kind="figures"
        ariaLabel={props.label}
        isLoading={props.isLoading}
        items={props.view.figures.map((figure) => ({ id: figure.id, term: figure.term, value: figure.value }))}
    />
)

const rowOf = (line: PublicCvLineView, labels: PublicCvLabels, isLoading: boolean): ListRowData => ({
    id: line.id,
    title: line.title,
    description: [line.sourceLabel, line.subject].filter(Boolean).join(" · "),
    leading: { icon: ExperienceGlyph },
    action: { label: `${labels.verify} ${line.code}`, variant: "border", href: line.verifyHref, endArrow: true },
    actionPlacement: "end",
    detail: (
        <Stack gap="identity">
            <Text tone="muted" isLoading={isLoading}>
                {line.signText}
            </Text>
            {line.proofText === "" ? null : (
                <Text tone="muted" isLoading={isLoading}>
                    {line.proofText}
                </Text>
            )}
        </Stack>
    ),
})

const SourceChips = (props: SourceChipsProps) => (
    <Tabs
        kind="filter"
        label={props.labels.sourcesLabel}
        items={[
            { id: "all", label: props.labels.allSources, count: props.view.total },
            ...props.view.sources.map((source) => ({ id: source.id, label: source.label, count: source.count })),
        ]}
        selectedKey={props.source}
        onSelect={props.onChooseSource}
    />
)

const LinesSection = (props: LinesSectionProps) => (
    <Stack gap="section">
        <Section
            kind="list"
            title={props.labels.linesTitle}
            headingLevel={2}
            {...(props.view.total === 0
                ? {}
                : { caption: [props.labels.note, props.view.proofNote].filter(Boolean).join(" ") })}
            isLoading={props.isLoading}
            {...(props.view.sources.length === 0 ? {} : { filter: <SourceChips {...props} /> })}
            items={props.view.lines.map((line) => rowOf(line, props.labels, props.isLoading))}
            empty={<EmptyNotice media={{ icon: ExperienceGlyph }} message={props.labels.empty} />}
        />
        {props.view.hidden > 0 ? (
            <Button variant="border" onPress={props.onShowMore}>
                {props.view.moreLabel}
            </Button>
        ) : null}
        {props.view.growNote === "" ? null : <Text tone="muted">{props.view.growNote}</Text>}
    </Stack>
)

/** Why the lines can be trusted: support read on demand, so it stands closed and its row already names the three steps. */
const WhySection = (props: WhySectionProps) => (
    <Accordion
        label={props.labels.whyTitle}
        headingLevel={2}
        items={[
            {
                id: "why",
                title: props.labels.whyTitle,
                summary: props.labels.steps.map((step) => step.label).join(" · "),
                content: (
                    <Stack gap="row">
                        <DescriptionList
                            layout="stacked"
                            isDivided
                            items={props.labels.steps.map((step) => ({
                                id: step.id,
                                term: step.label,
                                description: step.description,
                            }))}
                        />
                        <Text tone="muted">{props.labels.whyNote}</Text>
                    </Stack>
                ),
            },
        ]}
    />
)

/** The foot of the page: how the codes of the lines are read, said only while a line with a code shows, and the reader's own way in. */
const Foot = (props: FootProps) => (
    <Stack gap="row">
        <Divider />
        <Cluster gap="inline" justify="between" wrap>
            {props.hasLines ? <Text tone="muted">{props.labels.footNote}</Text> : null}
            <Link variant="plain" href={props.labels.signInHref}>
                {props.labels.footCta}
            </Link>
        </Cluster>
    </Stack>
)

const BodyByShape = (props: PublicCvBaseProps) => {
    const { props: data, on } = props
    switch (props.shape) {
        case "notFound":
            return (
                <NotFoundNotice
                    title={data.labels.notFoundTitle}
                    description={data.labels.notFoundDescription}
                    homeLabel={data.labels.notFoundHome}
                    homeHref={data.labels.homeHref}
                    staticsBaseUrl={data.staticsBaseUrl}
                />
            )
        case "read":
            return (
                <SlotView
                    scope="page"
                    slot={data.slot}
                    placeholder={data.placeholder}
                    labels={data.slotLabels}
                    onRetry={on.retry}
                    render={(view, isLoading) => (
                        <Stack gap="region">
                            {/* The tabs of the source filter carry the same counts: the figures stand only without them. */}
                            {view.total === 0 || view.sources.length > 0 ? null : (
                                <Figures label={data.labels.figuresLabel} view={view} isLoading={isLoading} />
                            )}
                            <LinesSection
                                labels={data.labels}
                                view={view}
                                source={data.source}
                                onChooseSource={on.chooseSource}
                                isLoading={isLoading}
                                onShowMore={on.showMore}
                            />
                            {view.total === 0 ? null : <WhySection labels={data.labels} />}
                        </Stack>
                    )}
                />
            )
    }
}

/** The header of a CV that was read: whose it is, that StarCi verified it and when, and, once there is a line to show, the share sheet. */
const headerOf = (view: PublicCvScreenView, isLoading: boolean, props: PublicCvBaseProps): PageHeaderContent => {
    const { props: data, on } = props
    return {
        title: view.name,
        titleScale: "standard",
        mark: <Avatar name={view.name} size="md" {...(view.avatarUrl === null ? {} : { src: view.avatarUrl })} />,
        meta: [view.total === 0 ? data.labels.unverified : data.labels.verifiedBy, view.facts]
            .filter(Boolean)
            .join(" · "),
        ...(view.total === 0
            ? {}
            : {
                  actions: (
                      <PublicCvShare
                          share={data.share}
                          labels={data.labels}
                          url={data.url}
                          previewSrc={data.previewSrc}
                          canShare={data.canShare}
                          onShareNative={on.shareNative}
                          isPhone={data.isPhone}
                          isShareOpen={data.isShareOpen}
                          isLoading={isLoading}
                          onSetShareOpen={on.setShareOpen}
                      />
                  ),
              }),
    }
}

/** Draws the public CV for recruiters at the reading measure: the owner in the page header with the share sheet, the figures, the verified lines and why to trust them. A CV that was not read has no owner to head the page. */
export const PublicCvBase = (props: PublicCvBaseProps) => {
    const { slot, placeholder, labels } = props.props
    const { isLoading, header } = slotFrameOf<PublicCvScreenView, PageHeaderContent | undefined>(slot, placeholder, {
        header: (view, loading) => headerOf(view, loading, props),
        headerFallback: undefined,
    })
    const hasLines = "items" in slot && slot.items.total > 0
    return (
        <Page measure="reading" isLoading={isLoading} {...(header === undefined ? {} : { header })}>
            <Stack gap="region">
                <BodyByShape {...props} />
                <Foot labels={labels} hasLines={hasLines} />
            </Stack>
        </Page>
    )
}

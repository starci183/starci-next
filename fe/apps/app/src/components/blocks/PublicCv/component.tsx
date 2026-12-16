import {
    Button,
    Cluster,
    Divider,
    Grid,
    Link,
    Page,
    Section,
    Stack,
    SurfaceCard,
    Tabs,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { ExperienceGlyph, NotFoundNotice, SlotView } from "@starci-next/ui"
import type { PublicCvLabels, PublicCvLineView, PublicCvScreenView } from "@/modules/types"
import { PublicCvHero, PublicCvTopBar } from "./sections"
import type { PublicCvBaseProps } from "./types"

/** Placeholder view handed to SlotView while the public CV loads. */
export const PUBLIC_CV_PLACEHOLDER: PublicCvScreenView = {
    name: "",
    avatarUrl: null,
    facts: "",
    total: 0,
    figures: [],
    sources: [],
    lines: [],
    hidden: 0,
    moreLabel: "",
    growNote: "",
}

const STEP_MARK = { icon: ExperienceGlyph } as const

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
    readonly isLoading: boolean
}

interface FootProps {
    readonly labels: PublicCvLabels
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
    ...(line.subject === "" ? {} : { description: line.subject }),
    leading: { icon: ExperienceGlyph },
    badges: [{ label: line.sourceLabel, tone: "neutral" }],
    detail: (
        <Stack gap="row">
            <Cluster gap="inline" wrap align="center">
                <Text tone="muted" isLoading={isLoading}>
                    {line.proofText}
                </Text>
                <Text tone="muted" isLoading={isLoading}>
                    {labels.aiText}
                </Text>
                <Text role="label.item" isLoading={isLoading}>
                    {line.signText}
                </Text>
            </Cluster>
            <Cluster gap="inline">
                <Button variant="border" href={line.verifyHref} endArrow isLoading={isLoading}>
                    {`${labels.verify} ${line.code}`}
                </Button>
            </Cluster>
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
            count={props.view.total}
            caption={props.labels.note}
            isLoading={props.isLoading}
            {...(props.view.sources.length === 0 ? {} : { filter: <SourceChips {...props} /> })}
            items={props.view.lines.map((line) => rowOf(line, props.labels, props.isLoading))}
            empty={<Text tone="muted">{props.labels.empty}</Text>}
        />
        {props.view.hidden > 0 ? (
            <Button variant="border" onPress={props.onShowMore}>
                {props.view.moreLabel}
            </Button>
        ) : null}
        {props.view.growNote === "" ? null : <Text tone="muted">{props.view.growNote}</Text>}
    </Stack>
)

const WhySection = (props: WhySectionProps) => (
    <Section title={props.labels.whyTitle} headingLevel={2} caption={props.labels.whyNote} isLoading={props.isLoading}>
        <Grid kind="cards" columns={3}>
            {props.labels.steps.map((step) => (
                <SurfaceCard
                    key={step.id}
                    kind="tile"
                    name={step.label}
                    description={step.description}
                    mark={STEP_MARK}
                    isLoading={props.isLoading}
                />
            ))}
        </Grid>
    </Section>
)

const Foot = (props: FootProps) => (
    <Stack gap="row">
        <Divider />
        <Cluster gap="inline" justify="between" wrap>
            <Text tone="muted">{props.labels.footNote}</Text>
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
                    slot={data.slot}
                    placeholder={data.placeholder}
                    labels={data.slotLabels}
                    onRetry={on.retry}
                    render={(view, isLoading) => (
                        <Stack gap="region">
                            <PublicCvHero
                                view={view}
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
                                staticsBaseUrl={data.staticsBaseUrl}
                            />
                            <Figures label={data.labels.figuresLabel} view={view} isLoading={isLoading} />
                            <LinesSection
                                labels={data.labels}
                                view={view}
                                source={data.source}
                                onChooseSource={on.chooseSource}
                                isLoading={isLoading}
                                onShowMore={on.showMore}
                            />
                            <WhySection labels={data.labels} isLoading={isLoading} />
                        </Stack>
                    )}
                />
            )
    }
}

/** Draws the public CV for recruiters: top bar, owner hero, figures, verified lines, trust cards, and share sheet. */
export const PublicCvBase = (props: PublicCvBaseProps) => {
    if (props.shape === "notFound" && props.props.isStandaloneNotFound) {
        return (
            <Page>
                <NotFoundNotice
                    title={props.props.labels.notFoundTitle}
                    description={props.props.labels.notFoundDescription}
                    homeLabel={props.props.labels.notFoundHome}
                    homeHref={props.props.labels.homeHref}
                    staticsBaseUrl={props.props.staticsBaseUrl}
                />
            </Page>
        )
    }
    return (
        <Page>
            <Stack gap="region">
                <PublicCvTopBar
                    topBar={props.props.topBar}
                    onChooseLanguage={props.on.chooseLanguage}
                    onOpenSignIn={props.on.openSignIn}
                />
                <BodyByShape {...props} />
                <Foot labels={props.props.labels} />
            </Stack>
        </Page>
    )
}

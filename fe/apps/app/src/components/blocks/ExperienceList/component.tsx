import {
    Alert,
    AlertDialog,
    Badge,
    Button,
    Cluster,
    EmptyNotice,
    Heading,
    Page,
    Section,
    Stack,
    SurfaceCard,
    Switch,
    Tabs,
    Text,
    Textarea,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import type { ExperienceListView } from "@/modules/types"
import type {
    ExperienceCardPartProps,
    ExperienceListActions,
    ExperienceListBaseProps,
    ExperienceListLabels,
} from "./types"

export type { ExperienceListActions, ExperienceListBaseProps, ExperienceListLabels } from "./types"

/** The list SlotView hands the render while the first read loads. */
export const EXPERIENCE_PLACEHOLDER: ExperienceListView = {
    meta: "", tabs: [], sources: [], cards: [], ways: undefined, claims: [], confirmLine: undefined,
}

interface ExperienceCardProps extends ExperienceCardPartProps { readonly isLoading: boolean }
interface ReadyProps { readonly view: ExperienceListView; readonly labels: ExperienceListLabels; readonly on: ExperienceListActions; readonly source: string; readonly isLoading: boolean }
interface FirstVisitProps { readonly view: ExperienceListView; readonly labels: ExperienceListLabels; readonly isLoading: boolean }
interface EmptyTabProps { readonly labels: ExperienceListLabels; readonly on: ExperienceListActions }
interface ClaimsProps { readonly view: ExperienceListView; readonly labels: ExperienceListLabels; readonly on: ExperienceListActions; readonly isLoading: boolean }

const CardEdit = (props: ExperienceCardPartProps) => {
    const { card, labels, on } = props
    if (card.edit === undefined) return null
    return (
        <Stack gap="row">
            <Textarea
                label={labels.editVi}
                value={card.edit.vi}
                rows={4}
                onValueChange={(text) => on.editLine(card.itemId, "vi", text)}
            />
            <Textarea
                label={labels.editEn}
                value={card.edit.en}
                rows={4}
                onValueChange={(text) => on.editLine(card.itemId, "en", text)}
            />
            <Cluster gap="inline" wrap>
                {card.edit.chips.map((chip) => (
                    <Badge key={chip.id} tone="neutral">
                        {chip.label}
                    </Badge>
                ))}
            </Cluster>
            <Cluster gap="inline" wrap align="center">
                <Button variant="border" isPending={card.isBusy} onPress={() => on.askSend(card.itemId)}>
                    {card.edit.sendLabel}
                </Button>
                <Text tone="muted">{labels.sendHint}</Text>
            </Cluster>
        </Stack>
    )
}

const CardVerified = (props: ExperienceCardPartProps) => {
    const { card, labels, on } = props
    if (card.verified === undefined) return null
    const verified = card.verified
    return (
        <Cluster gap="inline" wrap align="center">
            <Switch
                label={verified.isShown ? labels.shown : labels.hidden}
                isLabelHidden
                isSelected={verified.isShown}
                isDisabled={card.isBusy}
                onSelectedChange={() => on.toggleShown(card.itemId)}
            />
            <Text tone="muted">{verified.isShown ? labels.shown : labels.hidden}</Text>
            <Button variant="border" onPress={() => on.copyLink(card.itemId, verified.url)}>
                {verified.isCopied ? labels.copiedLink : labels.copyLink}
            </Button>
        </Cluster>
    )
}

const ExperienceCard = (props: ExperienceCardProps) => {
    const { card, labels, on } = props
    return (
        <SurfaceCard ariaLabel={card.title || labels.title} height="fill" isLoading={props.isLoading}>
            <Stack gap="row">
                <Cluster gap="inline" wrap justify="between" align="center">
                    <Cluster gap="identity" wrap align="center">
                        <Badge tone="neutral">{card.source}</Badge>
                        <Badge tone={card.stateTone}>{card.state}</Badge>
                    </Cluster>
                    <Text tone="muted" isLoading={props.isLoading}>
                        {card.dateText}
                    </Text>
                </Cluster>
                <Heading level={3} isLoading={props.isLoading}>
                    {card.title}
                </Heading>
                {card.subtitle === undefined ? null : (
                    <Text tone="muted" isLoading={props.isLoading}>
                        {card.subtitle}
                    </Text>
                )}
                {card.returnNote === undefined ? null : (
                    <Alert tone="cautionary" title={labels.returnedNote} description={card.returnNote} />
                )}
                {card.tags.length === 0 ? null : (
                    <Cluster gap="inline" wrap>
                        {card.tags.map((chip) => (
                            <Badge key={chip.id} tone="neutral">
                                {chip.label}
                            </Badge>
                        ))}
                    </Cluster>
                )}
                {card.note === undefined ? null : <Text tone="muted">{card.note}</Text>}
                <CardEdit card={card} labels={labels} on={on} />
                {card.isReturned && !card.isEditing ? (
                    <div>
                        <Button variant="border" onPress={() => on.startEdit(card.itemId)}>
                            {labels.reopen}
                        </Button>
                    </div>
                ) : null}
                <CardVerified card={card} labels={labels} on={on} />
                {card.notice === undefined ? null : <Alert tone="negative" title={card.notice} />}
            </Stack>
        </SurfaceCard>
    )
}

const FirstVisit = (props: FirstVisitProps) => (
    <Stack gap="region">
        <Alert tone="informative" title={props.labels.firstTitle} description={props.labels.firstText} />
        <Section
            kind="list"
            ariaLabel={props.labels.waysLabel}
            isLoading={props.isLoading}
            items={(props.view.ways ?? []).map((way): ListRowData => ({ ...way }))}
            empty={null}
        />
    </Stack>
)

const EmptyTab = (props: EmptyTabProps) => (
    <EmptyNotice
        message={props.labels.emptyTabTitle}
        description={props.labels.emptyTabText}
        actionLabel={props.labels.showAll}
        onAction={() => props.on.selectTab("all")}
        frame="frameless"
    />
)

const Claims = (props: ClaimsProps) => (
    <Section
        kind="list"
        title={props.labels.claimsTitle}
        headingLevel={2}
        count={props.view.claims.length}
        isLoading={props.isLoading}
        items={props.view.claims.map((claim): ListRowData => ({
            id: claim.patternId,
            title: claim.title,
            description: claim.description,
            action: { label: props.labels.claimAction, press: () => props.on.claim(claim.patternId) },
        }))}
        empty={null}
    />
)

const Items = (props: ReadyProps) => (
    <Stack gap="region">
        <Tabs
            kind="filter"
            label={props.labels.sourcesLabel}
            items={props.view.sources.map((source) => ({ id: source.id, label: source.label, count: source.count }))}
            selectedKey={props.source}
            onSelect={props.on.selectSource}
        />
        {props.view.cards.length === 0 ? (
            <EmptyTab labels={props.labels} on={props.on} />
        ) : (
            <Stack gap="row">
                {props.view.cards.map((card) => (
                    <ExperienceCard key={card.itemId} card={card} labels={props.labels} on={props.on} isLoading={props.isLoading} />
                ))}
            </Stack>
        )}
        {props.view.claims.length === 0 ? null : (
            <Claims view={props.view} labels={props.labels} on={props.on} isLoading={props.isLoading} />
        )}
    </Stack>
)

const pageHeaderOf = (props: ExperienceListBaseProps): PageHeaderContent => {
    const { labels, meta, tabs, tab } = props.props
    return {
        breadcrumbs: {
            label: labels.crumbLabel,
            items: [
                { id: "profile", label: labels.crumbProfile, href: labels.crumbHref },
                { id: "experience", label: labels.title },
            ],
        },
        title: labels.title,
        titleScale: "standard",
        ...(meta === undefined ? {} : { meta }),
        ...(tabs === undefined
            ? {}
            : {
                  tabs: {
                      label: labels.tabsLabel,
                      kind: "views" as const,
                      items: tabs,
                      selectedKey: tab,
                      onSelect: props.on.selectTab,
                  },
              }),
    }
}

/** Draws Experience: trail Profile / Experience, state tabs, source chips, item cards, and confirmation dialog. */
export const ExperienceListBase = (props: ExperienceListBaseProps) => {
    const { labels, confirmLine, source } = props.props
    const header = pageHeaderOf(props)
    return (
        <SlotView
            onRetry={props.on.retry}
            labels={props.props.slotLabels}
            placeholder={props.props.placeholder}
            slot={props.props.slot}
            render={(view, isLoading) =>
                view.ways === undefined ? (
                    <Items view={view} labels={labels} on={props.on} source={source} isLoading={isLoading} />
                ) : (
                    <FirstVisit view={view} labels={labels} isLoading={isLoading} />
                )
            }
            frame={({ body, isLoading }) => (
                <Page isLoading={isLoading} header={header}>
                    {body}
                    <AlertDialog
                        title={labels.confirmTitle}
                        description={`${labels.confirmText} "${confirmLine ?? ""}"`}
                        tone="cautionary"
                        confirmLabel={labels.confirmAction}
                        cancelLabel={labels.confirmCancel}
                        isOpen={props.props.isConfirmOpen}
                        onOpenChange={(isOpen) => {
                            if (!isOpen) props.on.cancelSend()
                        }}
                        onConfirm={props.on.confirmSend}
                        onCancel={props.on.cancelSend}
                    />
                </Page>
            )}
        />
    )
}

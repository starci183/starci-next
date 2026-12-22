import {
    Accordion,
    Alert,
    Button,
    DescriptionList,
    EmptyNotice,
    Page,
    Section,
    Stack,
    Text,
    type AccordionItem,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { DeviceGlyph, DevicesCommands, DevicesConnectDialog, DevicesCreateDialog, DevicesCreatedToken, SlotView, StepRows } from "@starci-next/ui"
import { slotFrameOf, type DeviceRow, type DevicesPairBaseProps, type TokenRow } from "@/modules/types"

interface DevicesBodyProps extends DevicesPairBaseProps {
    readonly devices: ReadonlyArray<DeviceRow>
    readonly isLoading: boolean
}

interface McpTokensViewProps extends DevicesPairBaseProps {
    readonly tokens: ReadonlyArray<TokenRow>
    readonly isLoading: boolean
}

const deviceRowOf = (device: DeviceRow, props: DevicesPairBaseProps): ListRowData => ({
    id: device.id,
    title: device.name,
    description: device.isOnline ? `${props.props.labels.online} · ${device.detail}` : device.detail,
    ...(device.isOnline ? {} : { badges: [{ label: props.props.labels.offline, tone: "warning" }] as const }),
    action: { label: props.props.labels.revoke, press: () => props.on.revoke(device.id), isPending: device.isRevoking },
})

/** The paired machines: what stands connected, each with its revoke; none yet says so with the one way to add one. */
const DevicesBody = (props: DevicesBodyProps) => {
    const { labels } = props.props
    if (props.devices.length === 0) {
        return (
            <Stack gap="section">
                <EmptyNotice
                    media={{ icon: DeviceGlyph }}
                    message={labels.emptyTitle}
                    description={labels.emptyText}
                    actionLabel={labels.connect}
                    onAction={() => props.on.openConnect(true)}
                />
                <Section title={labels.connectNewTitle} headingLevel={2}>
                    <StepRows steps={props.props.steps} copy={copyOf(props)} />
                </Section>
            </Stack>
        )
    }
    return (
        <Section
            kind="list"
            title={labels.pairedTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={props.devices.map((device) => deviceRowOf(device, props))}
            empty={null}
            caption={props.props.caption(props.devices.length)}
        />
    )
}

/** The words of the Copy command every install command carries. */
const copyOf = (props: DevicesPairBaseProps) => ({
    copy: props.props.labels.copy,
    copied: props.props.labels.copied,
    copyError: props.props.labels.copyFailed,
})

/** What the CLI may and may not do, read in full inside its row. */
const Rules = (props: DevicesPairBaseProps) => (
    <Section ariaLabel={props.props.labels.rulesTitle}>
        <DescriptionList
            layout="stacked"
            isDivided
            items={props.props.rules.map((rule) => ({
                id: rule.id,
                term: <Text tone="muted">{rule.isAllowed ? props.props.labels.allowed : props.props.labels.denied}</Text>,
                description: rule.note === undefined ? rule.text : `${rule.text}. ${rule.note}`,
            }))}
        />
    </Section>
)

/** The rules row: its answer is how many things the CLI may and may not do. */
const rulesItemOf = (props: DevicesPairBaseProps): AccordionItem => ({
    id: "rules",
    title: props.props.labels.rulesTitle,
    summary: props.props.summaries.rules,
    content: <Rules {...props} />,
})

/** What supports the machines tab: how to connect one more, the full install, its common errors and the CLI's limits. */
const devicesGuideOf = (props: DevicesPairBaseProps, hasDevices: boolean): ReadonlyArray<AccordionItem> => {
    const { labels, steps, install, summaries } = props.props
    return [
        ...(hasDevices
            ? [
                  {
                      id: "connect-more",
                      title: labels.connectMoreTitle,
                      summary: summaries.connectMore,
                      content: <StepRows steps={steps} copy={copyOf(props)} />,
                  },
              ]
            : []),
        {
            id: "install",
            title: labels.installTitle,
            summary: summaries.install,
            content: <StepRows steps={install.steps} copy={copyOf(props)} />,
        },
        {
            id: "install-errors",
            title: labels.installErrorsTitle,
            summary: summaries.errors,
            content: (
                <Section ariaLabel={labels.installErrorsTitle}>
                    <DescriptionList
                        layout="stacked"
                        isDivided
                        items={install.errors.map((error) => ({ id: error.id, term: error.title, description: error.note }))}
                    />
                </Section>
            ),
        },
        rulesItemOf(props),
    ]
}

const McpTokensView = (props: McpTokensViewProps) => {
    const { labels, mcp } = props.props
    return (
        <Stack gap="section">
            <DevicesCreatedToken {...props} />
            {props.tokens.length === 0 ? (
                <EmptyNotice
                    media={{ icon: DeviceGlyph }}
                    message={labels.mcpTokensEmpty}
                    description={mcp.caption}
                    actionLabel={labels.mcpCreate}
                    onAction={() => props.on.openCreate(true)}
                />
            ) : (
                <Section
                    kind="list"
                    title={labels.mcpTokensTitle}
                    headingLevel={2}
                    isLoading={props.isLoading}
                    empty={null}
                    caption={mcp.caption}
                    items={props.tokens.map((token): ListRowData => ({
                        id: token.id,
                        title: token.name,
                        description: token.detail,
                        action: {
                            label: labels.revoke,
                            press: () => props.on.revokeToken(token.id),
                            isPending: token.isRevoking,
                        },
                    }))}
                />
            )}
            {mcp.notice === "" ? null : <Alert tone="negative" title={mcp.notice} />}
        </Stack>
    )
}

/**
 * The MCP tab: the tokens first, then the commands that use them. The commands stand open while there is no token yet or one was
 * just created; afterwards they wait in a row, beside the CLI's limits.
 */
const McpBody = (props: DevicesPairBaseProps) => {
    const { labels, mcp, summaries } = props.props
    const isSetUp = "items" in mcp.tokens && mcp.tokens.items.length > 0 && mcp.createdSecret === undefined
    return (
        <Stack gap="region">
            <SlotView
                slot={mcp.tokens}
                placeholder={mcp.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retryTokens}
                errorDescription={props.props.errorText}
                render={(tokens, isLoading) => <McpTokensView {...props} tokens={tokens} isLoading={isLoading} />}
            />
            {isSetUp ? null : (
                <Section title={labels.mcpAskTitle} headingLevel={2}>
                    <DevicesCommands {...props} />
                </Section>
            )}
            <Accordion
                label={labels.guideLabel}
                items={[
                    ...(isSetUp
                        ? [
                              {
                                  id: "commands",
                                  title: labels.mcpAskTitle,
                                  summary: summaries.mcpCommands,
                                  content: <DevicesCommands {...props} />,
                              },
                          ]
                        : []),
                    rulesItemOf(props),
                ]}
            />
        </Stack>
    )
}

/**
 * The header of the screen. Its one command follows the tab: pair a machine, or create a token; an empty list holds that command
 * itself, so the header leaves it out.
 */
const bandOf = (devices: ReadonlyArray<DeviceRow> | undefined, props: DevicesPairBaseProps): PageHeaderContent => {
    const { labels, tab, mcpCount } = props.props
    const isConnectHere = tab === "devices" && devices?.length !== 0
    const isFull = isConnectHere && devices !== undefined && props.props.isFull(devices.length)
    const isCreateHere = tab === "mcp" && mcpCount !== undefined && mcpCount > 0
    return {
        breadcrumbs: "root",
        title: labels.pageTitle,
        meta: props.props.meta(devices?.length),
        ...(isConnectHere || isCreateHere
            ? {
                  actions: (
                      <Button
                          variant="primary"
                          startGlyph="plus"
                          isDisabled={isFull}
                          {...(isFull ? { disabledReason: props.props.caption(devices.length) } : {})}
                          onPress={() => (isConnectHere ? props.on.openConnect(true) : props.on.openCreate(true))}
                      >
                          {isConnectHere ? labels.connect : labels.mcpCreate}
                      </Button>
                  ),
              }
            : {}),
        tabs: {
            label: labels.tabsLabel,
            kind: "views",
            labelVisibility: "always",
            selectedKey: tab,
            onSelect: (key) => props.on.selectTab(key === "mcp" ? "mcp" : "devices"),
            items: [
                { id: "devices", label: labels.devicesTab, ...(devices === undefined ? {} : { count: devices.length }) },
                { id: "mcp", label: labels.mcpTab, ...(mcpCount === undefined ? {} : { count: mcpCount }) },
            ],
        },
    }
}

/** The machines screen: paired devices tab and MCP tokens tab, each with what supports it folded below, and the two dialogs. */
export const DevicesPairBase = (props: DevicesPairBaseProps) => {
    const view = props.props
    const { isLoading, header } = slotFrameOf(view.devices, view.placeholder, {
        header: (devices) => bandOf(devices, props),
        headerFallback: bandOf(undefined, props),
    })
    const hasDevices = "items" in view.devices && view.devices.items.length > 0
    return (
        <Page measure="reading" isLoading={isLoading} header={header}>
            {view.tab === "devices" ? (
                <Stack gap="region">
                    <SlotView<ReadonlyArray<DeviceRow>>
                        slot={view.devices}
                        placeholder={view.placeholder}
                        labels={view.slotLabels}
                        onRetry={props.on.retry}
                        errorDescription={view.errorText}
                        render={(devices, loading) => <DevicesBody {...props} devices={devices} isLoading={loading} />}
                    />
                    <Accordion label={view.labels.guideLabel} items={devicesGuideOf(props, hasDevices)} />
                </Stack>
            ) : (
                <McpBody {...props} />
            )}
            <DevicesConnectDialog {...props} />
            <DevicesCreateDialog {...props} />
        </Page>
    )
}

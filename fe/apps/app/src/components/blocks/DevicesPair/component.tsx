import {
    Alert,
    Button,
    CopyField,
    EmptyNotice,
    Page,
    Pane,
    PaneGrid,
    PaneSection,
    Section,
    Stack,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { SlotView, StepRows } from "@starci-next/ui"
import { slotFrameOf, type DeviceRow, type DevicesPairBaseProps, type TokenRow } from "@/modules/types"
import { DevicesConnectDialog, DevicesCreateDialog } from "./dialogs"

/** The fake device list with the geometry of a settled one. */
export const PAIRED_DEVICES_PLACEHOLDER: ReadonlyArray<DeviceRow> = [1, 2].map((index) => ({
    id: `placeholder-${index}`,
    name: " ".repeat(14),
    detail: " ".repeat(30),
    isOnline: false,
    isRevoking: false,
}))

/** The fake token list with the geometry of a settled one. */
export const TOKENS_PLACEHOLDER: ReadonlyArray<TokenRow> = [1, 2].map((index) => ({
    id: `placeholder-${index}`,
    name: " ".repeat(14),
    detail: " ".repeat(30),
    isRevoking: false,
}))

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
    description: device.detail,
    badges: [
        {
            label: device.isOnline ? props.props.labels.online : props.props.labels.offline,
            tone: device.isOnline ? "success" : "muted",
            isDot: true,
        },
    ],
    action: { label: props.props.labels.revoke, press: () => props.on.revoke(device.id), isPending: device.isRevoking },
})

const DevicesBody = (props: DevicesBodyProps) => {
    const { labels } = props.props
    return (
        <Stack gap="section">
            <Section title={labels.connectNewTitle} headingLevel={2} isLoading={props.isLoading}>
                <StepRows steps={props.props.steps} isLoading={props.isLoading} />
            </Section>
            {props.devices.length === 0 ? (
                <Section title={labels.pairedTitle} headingLevel={2} count={0} isLoading={props.isLoading}>
                    <EmptyNotice mark="none" message={labels.emptyTitle} description={labels.emptyText} />
                </Section>
            ) : (
                <Section
                    kind="list"
                    title={labels.pairedTitle}
                    headingLevel={2}
                    count={props.devices.length}
                    isLoading={props.isLoading}
                    items={props.devices.map((device) => deviceRowOf(device, props))}
                    empty={null}
                    caption={props.props.caption(props.devices.length)}
                />
            )}
            <Section title={labels.installTitle} headingLevel={2} isLoading={props.isLoading}>
                <StepRows steps={props.props.install.steps} isLoading={props.isLoading} />
            </Section>
            <Section
                kind="list"
                title={labels.installErrorsTitle}
                headingLevel={3}
                empty={null}
                isLoading={props.isLoading}
                items={props.props.install.errors.map((error): ListRowData => ({
                    id: error.id,
                    title: error.title,
                    description: error.note,
                }))}
            />
        </Stack>
    )
}

const McpTokensView = (props: McpTokensViewProps) => {
    const { labels, mcp } = props.props
    return (
        <Stack gap="section">
            {mcp.createdSecret === undefined ? null : (
                <Alert
                    tone="cautionary"
                    title={labels.mcpCreatedTitle}
                    description={labels.mcpCreatedHint}
                    action={{ label: labels.mcpDismiss, onAction: props.on.dismissCreated }}
                    form={
                        <CopyField
                            label={labels.mcpCreatedTitle}
                            isLabelHidden
                            value={mcp.createdSecret}
                            copyLabel={labels.copy}
                            copiedLabel={labels.copied}
                            copyErrorLabel={labels.copyFailed}
                        />
                    }
                />
            )}
            {props.tokens.length === 0 ? (
                <Section title={labels.mcpTokensTitle} headingLevel={2} count={0} isLoading={props.isLoading}>
                    <EmptyNotice mark="none" message={labels.mcpTokensEmpty} />
                </Section>
            ) : (
                <Section
                    kind="list"
                    title={labels.mcpTokensTitle}
                    headingLevel={2}
                    count={props.tokens.length}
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
            <div>
                <Button variant="border" onPress={() => props.on.openCreate(true)}>
                    {labels.mcpCreate}
                </Button>
            </div>
        </Stack>
    )
}

const McpBody = (props: DevicesPairBaseProps) => {
    const { labels, mcp } = props.props
    return (
        <Stack gap="section">
            <Section title={labels.mcpAskTitle} headingLevel={2}>
                <Stack gap="inline">
                    <Text tone="muted">{labels.mcpAskText}</Text>
                    {mcp.commands.map((command) => (
                        <CopyField
                            key={command.id}
                            label={command.label}
                            value={command.command}
                            copyLabel={labels.copy}
                            copiedLabel={labels.copied}
                            copyErrorLabel={labels.copyFailed}
                        />
                    ))}
                </Stack>
            </Section>
            <SlotView
                slot={mcp.tokens}
                placeholder={mcp.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retryTokens}
                render={(tokens, isLoading) => <McpTokensView {...props} tokens={tokens} isLoading={isLoading} />}
            />
        </Stack>
    )
}

const Aside = (props: DevicesPairBaseProps) => (
    <Section
        title={props.props.labels.rulesTitle}
        kind="list"
        empty={null}
        items={props.props.rules.map((rule): ListRowData => ({
            id: rule.id,
            title: rule.text,
            ...(rule.note === undefined ? {} : { description: rule.note }),
            badges: [
                rule.isAllowed
                    ? { label: props.props.labels.allowed, tone: "success" as const }
                    : { label: props.props.labels.denied, tone: "danger" as const },
            ],
        }))}
    />
)

const bandOf = (devices: ReadonlyArray<DeviceRow> | undefined, props: DevicesPairBaseProps): PageHeaderContent => {
    const { labels, tab, mcpCount } = props.props
    return {
        breadcrumbs: "root",
        title: labels.pageTitle,
        meta: props.props.meta(devices?.length),
        ...(tab === "devices"
            ? {
                  actions: (
                      <Button variant="primary" startGlyph="plus" onPress={() => props.on.openConnect(true)}>
                          {labels.connect}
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

/** The machines screen: paired devices tab, MCP tokens tab, CLI rules aside, and connect/create dialogs. */
export const DevicesPairBase = (props: DevicesPairBaseProps) => {
    const view = props.props
    const { isLoading, header } = slotFrameOf(view.devices, view.placeholder, {
        header: (devices) => bandOf(devices, props),
        headerFallback: bandOf(undefined, props),
    })
    return (
        <Page chrome="panes" layout="workspace" isLoading={isLoading} header={header}>
            <PaneGrid
                label={view.labels.pageTitle}
                areas={{ base: ["main", "aside"], wide: ["main aside"] }}
                columns={{ base: ["fill"], wide: ["fill", "standard"] }}
            >
                <Pane area="main" scroll label={view.labels.pageTitle}>
                    <PaneSection gap="section">
                        <SlotView<ReadonlyArray<DeviceRow>>
                            slot={view.devices}
                            placeholder={view.placeholder}
                            labels={view.slotLabels}
                            onRetry={props.on.retry}
                            errorDescription={view.errorText}
                            render={(devices, loading) =>
                                view.tab === "devices" ? (
                                    <DevicesBody {...props} devices={devices} isLoading={loading} />
                                ) : (
                                    <McpBody {...props} />
                                )
                            }
                        />
                        <DevicesConnectDialog {...props} />
                        <DevicesCreateDialog {...props} />
                    </PaneSection>
                </Pane>
                <Pane area="aside" content="full" scroll label={view.labels.rulesTitle}>
                    <PaneSection gap="section">
                        <Aside {...props} />
                    </PaneSection>
                </Pane>
            </PaneGrid>
        </Page>
    )
}

import {
    Accordion,
    Alert,
    AlertDialog,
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
import { DeviceGlyph, DevicesConnectDialog, SlotView, StepBody, StepRows } from "@starci-next/ui"
import { slotFrameOf, type DeviceRow, type DevicesPairBaseProps } from "@/modules/types"

interface DevicesBodyProps extends DevicesPairBaseProps {
    readonly devices: ReadonlyArray<DeviceRow>
    readonly isLoading: boolean
}

const deviceRowOf = (device: DeviceRow, props: DevicesPairBaseProps): ListRowData => ({
    id: device.id,
    title: device.name,
    description: device.isOnline ? `${props.props.labels.online} · ${device.detail}` : device.detail,
    ...(device.isOnline ? {} : { badges: [{ label: props.props.labels.offline, tone: "warning" }] as const }),
    action: {
        label: props.props.labels.revoke,
        variant: "danger",
        press: () => props.on.askRevoke(device.id),
        isPending: device.isRevoking,
    },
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
    const caption = props.props.caption(props.devices.length)
    return (
        <Section
            kind="list"
            ariaLabel={labels.pairedTitle}
            isLoading={props.isLoading}
            items={props.devices.map((device) => deviceRowOf(device, props))}
            empty={null}
            {...(caption === undefined ? {} : { caption })}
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

/** The way to the page that holds the MCP address, the access tokens and the commands of the AI tools. */
const ConnectAiRow = (props: Pick<DevicesPairBaseProps, "props">) => {
    const { labels, connectAiHref } = props.props
    return (
        <Section
            kind="list"
            layout="settings"
            ariaLabel={labels.connectAiTitle}
            items={[
                {
                    id: "connect-ai",
                    title: labels.connectAiTitle,
                    description: labels.connectAiText,
                    action: { label: labels.connectAiAction, href: connectAiHref },
                },
            ]}
            empty={null}
        />
    )
}

/** What a machine that has StarCi Relay may still need: start with the machine, update, remove. They are tasks, not steps, so they carry no number. */
const RelayTasks = (props: DevicesPairBaseProps) => (
    <Section
        kind="list"
        ariaLabel={props.props.labels.tasksTitle}
        items={props.props.guide.tasks.map((task) => ({
            id: task.title,
            title: task.title,
            detail: (
                <Stack gap="identity">
                    <StepBody step={task} copy={copyOf(props)} />
                </Stack>
            ),
        }))}
        empty={null}
    />
)

/** What supports the list: how to connect one more, the tasks of a machine that has Relay, the common errors and the CLI's limits. */
const devicesGuideOf = (props: DevicesPairBaseProps, hasDevices: boolean): ReadonlyArray<AccordionItem> => {
    const { labels, steps, guide, summaries } = props.props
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
            id: "tasks",
            title: labels.tasksTitle,
            summary: summaries.tasks,
            content: <RelayTasks {...props} />,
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
                        items={guide.errors.map((error) => ({ id: error.id, term: error.title, description: error.note }))}
                    />
                </Section>
            ),
        },
        { id: "rules", title: labels.rulesTitle, summary: summaries.rules, content: <Rules {...props} /> },
    ]
}

/** Asked before a machine is revoked: which one, and what stops working on it. */
const RevokeDialog = (props: DevicesPairBaseProps) => {
    const { labels, revokingName } = props.props
    return revokingName === undefined ? null : (
        <AlertDialog
            title={labels.revokeTitle(revokingName)}
            description={labels.revokeText}
            tone="negative"
            confirmLabel={labels.revokeConfirm}
            cancelLabel={labels.revokeKeep}
            isOpen
            onOpenChange={(isOpen) => {
                if (!isOpen) props.on.cancelRevoke()
            }}
            onConfirm={props.on.confirmRevoke}
            onCancel={props.on.cancelRevoke}
        />
    )
}

/** The header of the screen: its one command pairs a machine; an empty list holds that command itself, so the header leaves it out. */
const bandOf = (devices: ReadonlyArray<DeviceRow> | undefined, props: DevicesPairBaseProps): PageHeaderContent => {
    const { labels } = props.props
    const fullReason = devices === undefined ? undefined : props.props.fullReason(devices.length)
    return {
        breadcrumbs: "root",
        title: labels.pageTitle,
        meta: props.props.meta(devices?.length),
        ...(devices?.length === 0
            ? {}
            : {
                  actions: (
                      <Button
                          variant="primary"
                          startGlyph="plus"
                          {...(fullReason === undefined ? {} : { isDisabled: true, disabledReason: fullReason })}
                          onPress={() => props.on.openConnect(true)}
                      >
                          {labels.connect}
                      </Button>
                  ),
              }),
    }
}

/** The machines screen: the paired machines, the way to the AI connection, and what supports the list folded below. */
export const DevicesPairBase = (props: DevicesPairBaseProps) => {
    const view = props.props
    const { isLoading, header } = slotFrameOf(view.devices, view.placeholder, {
        header: (devices) => bandOf(devices, props),
        headerFallback: bandOf(undefined, props),
    })
    const hasDevices = "items" in view.devices && view.devices.items.length > 0
    return (
        <Page measure="reading" isLoading={isLoading} header={header}>
            <Stack gap="region">
                {view.revokeIssue === undefined ? null : <Alert tone="negative" title={view.revokeIssue} />}
                <SlotView<ReadonlyArray<DeviceRow>>
                    slot={view.devices}
                    placeholder={view.placeholder}
                    labels={view.slotLabels}
                    onRetry={props.on.retry}
                    errorDescription={view.errorText}
                    render={(devices, loading) => <DevicesBody {...props} devices={devices} isLoading={loading} />}
                />
                <ConnectAiRow {...props} />
                <Accordion label={view.labels.guideLabel} items={devicesGuideOf(props, hasDevices)} />
            </Stack>
            <DevicesConnectDialog {...props} />
            <RevokeDialog {...props} />
        </Page>
    )
}

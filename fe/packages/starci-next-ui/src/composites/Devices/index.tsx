import {
    Alert,
    Button,
    CopyField,
    DescriptionList,
    Dialog,
    Input,
    Section,
    Stack,
    Text,
} from "@starci/grammar/common"
import type { DevicesPairBaseProps } from "./types"

export type {
    DeviceRow,
    DevicesInstallGuide,
    DevicesLabels,
    DevicesPairBaseProps,
    DevicesRule,
    DevicesSummaries,
    DevicesTab,
    TokenRow,
} from "./types"

interface DevicesConnectDialogProps {
    readonly props: DevicesPairBaseProps["props"]
    readonly on: DevicesPairBaseProps["on"]
}

interface DevicesCreateDialogProps {
    readonly props: DevicesPairBaseProps["props"]
    readonly on: DevicesPairBaseProps["on"]
}

/** The connect dialog: the code from the terminal, then the machine it names and the confirm. */
export const DevicesConnectDialog = (props: DevicesConnectDialogProps) => {
    const { labels, dialog } = props.props
    const alertDescription = dialog.isLimit ? labels.limitText : undefined
    const previewCaption = dialog.isLimit ? {} : { caption: labels.previewHint }
    return (
        <Dialog
            isOpen={dialog.isOpen}
            onOpenChange={props.on.openConnect}
            title={labels.dialogTitle}
            closeLabel={labels.closeLabel}
            size="sm"
            footer={
                <>
                    <Button variant="border" onPress={() => props.on.openConnect(false)}>
                        {labels.cancel}
                    </Button>
                    {dialog.isLimit ? (
                        <Button variant="primary" href={props.props.plansHref}>
                            {labels.plansLabel}
                        </Button>
                    ) : (
                        <Button
                            variant="primary"
                            onPress={props.on.confirm}
                            isDisabled={!dialog.canConfirm}
                            isPending={dialog.isConfirming}
                        >
                            {dialog.isConfirming ? labels.confirming : labels.confirm}
                        </Button>
                    )}
                </>
            }
        >
            <Stack gap="section">
                <Input
                    id="relay-pair-code"
                    name="userCode"
                    label={labels.codeLabel}
                    placeholder={labels.codePlaceholder}
                    value={dialog.code}
                    onValueChange={props.on.changeCode}
                    isInvalid={dialog.isCodeUnknown}
                    errorMessage={dialog.isCodeUnknown ? labels.codeUnknown : undefined}
                />
                {dialog.preview === undefined ? null : (
                    <Section ariaLabel={labels.dialogTitle} {...previewCaption}>
                        <DescriptionList
                            isDivided
                            items={[
                                { id: "name", term: labels.previewName, description: dialog.preview.name },
                                { id: "system", term: labels.previewSystem, description: dialog.preview.system },
                                { id: "expires", term: labels.previewExpires, description: dialog.preview.expires },
                            ]}
                        />
                    </Section>
                )}
                {dialog.notice === "" ? null : (
                    <Alert
                        tone="cautionary"
                        title={dialog.isLimit ? labels.limitTitle : dialog.notice}
                        description={alertDescription}
                    />
                )}
            </Stack>
        </Dialog>
    )
}

/** The dialog that names a new MCP token. */
export const DevicesCreateDialog = (props: DevicesCreateDialogProps) => {
    const { labels, mcp } = props.props
    return (
        <Dialog
            isOpen={mcp.isCreateOpen}
            onOpenChange={props.on.openCreate}
            title={labels.mcpCreateTitle}
            closeLabel={labels.closeLabel}
            size="sm"
            footer={
                <>
                    <Button variant="border" onPress={() => props.on.openCreate(false)}>
                        {labels.cancel}
                    </Button>
                    <Button
                        variant="primary"
                        onPress={props.on.createToken}
                        isDisabled={mcp.name.trim() === ""}
                        isPending={mcp.isCreating}
                    >
                        {mcp.isCreating ? labels.mcpCreating : labels.mcpCreate}
                    </Button>
                </>
            }
        >
            <Input
                id="mcp-token-name"
                name="name"
                label={labels.mcpNameLabel}
                description={labels.mcpCreateHint}
                placeholder={labels.mcpNamePlaceholder}
                value={mcp.name}
                onValueChange={props.on.changeName}
            />
        </Dialog>
    )
}

/** Props for {@link DevicesCreatedToken}. */
export type DevicesCreatedTokenProps = Pick<DevicesPairBaseProps, "props" | "on">

/** The token just created, shown once: it stays until the learner says it is saved. */
export const DevicesCreatedToken = (props: DevicesCreatedTokenProps) => {
    const { labels, mcp } = props.props
    return mcp.createdSecret === undefined ? null : (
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
    )
}

/** Props for {@link DevicesCommands}. */
export type DevicesCommandsProps = Pick<DevicesPairBaseProps, "props">

/** The commands that add the MCP server to Claude Code and Codex. */
export const DevicesCommands = (props: DevicesCommandsProps) => {
    const { labels, mcp } = props.props
    return (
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
    )
}

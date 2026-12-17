import {
    Alert,
    Button,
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
    return (
        <Dialog
            isOpen={dialog.isOpen}
            onOpenChange={props.on.openConnect}
            title={labels.dialogTitle}
            closeLabel={labels.closeLabel}
            size="sm"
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
                    <Section title={labels.previewName} headingLevel={3}>
                        <Stack gap="inline">
                            <DescriptionList
                                isDivided
                                items={[
                                    { id: "name", term: labels.previewName, description: dialog.preview.name },
                                    { id: "system", term: labels.previewSystem, description: dialog.preview.system },
                                    { id: "expires", term: labels.previewExpires, description: dialog.preview.expires },
                                ]}
                            />
                            <Text tone="muted">{labels.previewHint}</Text>
                        </Stack>
                    </Section>
                )}
                {dialog.notice === "" ? null : (
                    <Alert
                        tone="cautionary"
                        title={dialog.isLimit ? labels.limitTitle : dialog.notice}
                        description={alertDescription}
                    />
                )}
                {dialog.isLimit ? (
                    <Button variant="primary" width="fill" href={props.props.plansHref}>
                        {labels.plansLabel}
                    </Button>
                ) : (
                    <Button
                        variant="primary"
                        width="fill"
                        onPress={props.on.confirm}
                        isDisabled={!dialog.canConfirm}
                        isPending={dialog.isConfirming}
                    >
                        {dialog.isConfirming ? labels.confirming : labels.confirm}
                    </Button>
                )}
                <Button variant="border" width="fill" onPress={() => props.on.openConnect(false)}>
                    {labels.cancel}
                </Button>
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
        >
            <Stack gap="row">
                <Input
                    id="mcp-token-name"
                    name="name"
                    label={labels.mcpNameLabel}
                    description={labels.mcpCreateHint}
                    placeholder={labels.mcpNamePlaceholder}
                    value={mcp.name}
                    onValueChange={props.on.changeName}
                />
                <Button
                    variant="primary"
                    width="fill"
                    onPress={props.on.createToken}
                    isDisabled={mcp.name.trim() === ""}
                    isPending={mcp.isCreating}
                >
                    {mcp.isCreating ? labels.mcpCreating : labels.mcpCreate}
                </Button>
                <Button variant="border" width="fill" onPress={() => props.on.openCreate(false)}>
                    {labels.cancel}
                </Button>
            </Stack>
        </Dialog>
    )
}

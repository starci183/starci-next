import {
    Alert,
    Button,
    DescriptionList,
    Dialog,
    Input,
    Section,
    Stack,
} from "@starci/grammar/common"
import type { DevicesPairBaseProps } from "./types"

export type {
    DeviceRow,
    DevicesInstallGuide,
    DevicesLabels,
    DevicesPairBaseProps,
    DevicesRule,
    DevicesSummaries,
} from "./types"

interface DevicesConnectDialogProps {
    readonly props: DevicesPairBaseProps["props"]
    readonly on: DevicesPairBaseProps["on"]
}

interface PlansActionProps {
    readonly href: string | undefined
    readonly label: string
}

/** The way to a plan with more machines; nothing when the reader has the largest one already. */
const PlansAction = (props: PlansActionProps) =>
    props.href === undefined ? null : (
        <Button variant="primary" href={props.href}>
            {props.label}
        </Button>
    )

/** The connect dialog: the code from the terminal, then the machine it names and the confirm. */
export const DevicesConnectDialog = (props: DevicesConnectDialogProps) => {
    const { labels, dialog } = props.props
    const alertDescription = dialog.isLimit ? labels.limitText : undefined
    const { plansHref } = props.props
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
                        <PlansAction href={plansHref} label={labels.plansLabel} />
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

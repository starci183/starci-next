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
    DevicesLabels,
    DevicesPairBaseProps,
    DevicesRelayGuide,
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
        <Button variant="primary" href={props.href} endArrow>
            {props.label}
        </Button>
    )

/** The connect dialog: the code from the terminal, then the machine it names and the confirm. */
export const DevicesConnectDialog = (props: DevicesConnectDialogProps) => {
    const { labels, dialog } = props.props
    const alertDescription = dialog.isLimit ? labels.limitText : undefined
    const { plansHref } = props.props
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
                            isPending={dialog.isReading || dialog.isConfirming}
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
                    isInvalid={dialog.codeProblem !== undefined}
                    errorMessage={dialog.codeProblem}
                />
                {dialog.preview === undefined ? null : (
                    <Section ariaLabel={labels.dialogTitle}>
                        <Stack gap="inline">
                            {dialog.isLimit ? null : <Text as="p">{labels.previewHint}</Text>}
                            <DescriptionList
                                isDivided
                                items={[
                                    { id: "name", term: labels.previewName, description: dialog.preview.name },
                                    { id: "system", term: labels.previewSystem, description: dialog.preview.system },
                                    { id: "expires", term: labels.previewExpires, description: dialog.preview.expires },
                                ]}
                            />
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
            </Stack>
        </Dialog>
    )
}

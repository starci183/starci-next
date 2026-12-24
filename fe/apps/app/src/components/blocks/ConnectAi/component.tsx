import {
    Accordion,
    Alert,
    AlertDialog,
    Button,
    CopyField,
    DescriptionList,
    Dialog,
    EmptyNotice,
    Input,
    Page,
    Section,
    Stack,
    Text,
    type ListRowData,
} from "@starci/grammar/common"
import { SlotView, StepRows } from "@starci-next/ui"
import type { ConnectAiToken, ConnectAiBaseProps } from "@/modules/types"

/** Blank text of the width the skeleton needs: non-breaking spaces carry no readable word into the page or the accessibility tree. */
const blank = (width: number): string => " ".repeat(width)

/** The fake token list with the geometry of a settled one. */
export const CONNECT_AI_PLACEHOLDER: ReadonlyArray<ConnectAiToken> = [1, 2].map((index) => ({
    id: `placeholder-${index}`,
    name: blank(10),
    detail: blank(8),
    isRevoking: false,
}))

const tokenRowOf = (token: ConnectAiToken, props: ConnectAiBaseProps): ListRowData => ({
    id: token.id,
    title: token.name,
    description: token.detail,
    action: {
        label: props.props.labels.revoke,
        variant: "danger",
        press: () => props.on.askRevoke(token.id),
        isPending: token.isRevoking,
    },
})

/** The token just created, shown once: it stays until the learner says it is saved. */
const CreatedToken = (props: ConnectAiBaseProps) => {
    const view = props.props
    return view.createdSecret === undefined ? null : (
        <Alert
            tone="cautionary"
            title={view.labels.createdTitle}
            description={view.labels.createdHint}
            action={{ label: view.labels.dismiss, onAction: props.on.dismissCreated }}
            form={
                <CopyField
                    label={view.labels.createdTitle}
                    isLabelHidden
                    value={view.createdSecret}
                    copyLabel={view.labels.copy}
                    copiedLabel={view.labels.copied}
                    copyErrorLabel={view.labels.copyFailed}
                />
            }
        />
    )
}

/** The address the assistant is pointed at. */
const Endpoint = (props: Pick<ConnectAiBaseProps, "props">) => {
    const view = props.props
    return (
        <Section title={view.labels.endpointTitle} headingLevel={2}>
            <Stack gap="inline">
                <Text role="body" tone="muted">
                    {view.labels.endpointHint}
                </Text>
                <CopyField
                    label={view.labels.endpointTitle}
                    isLabelHidden
                    value={view.endpoint}
                    copyLabel={view.labels.copy}
                    copiedLabel={view.labels.copied}
                    copyErrorLabel={view.labels.copyFailed}
                />
            </Stack>
        </Section>
    )
}

/** The tokens as one list, each with its revoke; none yet says so with the one way to make one. */
const Tokens = (props: ConnectAiBaseProps) => {
    const view = props.props
    return (
        <SlotView
            slot={view.tokens}
            placeholder={view.placeholder}
            labels={view.slotLabels}
            onRetry={props.on.retry}
            render={(tokens, isLoading) =>
                tokens.length === 0 ? (
                    <Section title={view.labels.tokensTitle} headingLevel={2} isLoading={isLoading}>
                        <EmptyNotice
                            message={view.labels.tokensEmpty}
                            description={view.labels.tokensEmptyText}
                            actionLabel={view.labels.create}
                            onAction={() => props.on.openCreate(true)}
                        />
                    </Section>
                ) : (
                    <Section
                        kind="list"
                        title={view.labels.tokensTitle}
                        headingLevel={2}
                        count={tokens.length}
                        isLoading={isLoading}
                        items={tokens.map((token) => tokenRowOf(token, props))}
                        empty={null}
                        caption={view.labels.tokensLimit}
                    />
                )
            }
        />
    )
}

/** The dialog that names a new token. */
const CreateDialog = (props: ConnectAiBaseProps) => {
    const view = props.props
    return (
        <Dialog
            isOpen={view.isCreateOpen}
            onOpenChange={props.on.openCreate}
            title={view.labels.createTitle}
            closeLabel={view.labels.closeLabel}
            size="sm"
            footer={
                <>
                    <Button variant="border" onPress={() => props.on.openCreate(false)}>
                        {view.labels.cancel}
                    </Button>
                    <Button
                        variant="primary"
                        onPress={props.on.create}
                        isDisabled={view.name.trim() === ""}
                        disabledReason={view.labels.createNeedsName}
                        isPending={view.isCreating}
                    >
                        {view.isCreating ? view.labels.creating : view.labels.create}
                    </Button>
                </>
            }
        >
            <Input
                id="mcp-token-name"
                name="name"
                label={view.labels.nameLabel}
                placeholder={view.labels.namePlaceholder}
                value={view.name}
                onValueChange={props.on.changeName}
            />
        </Dialog>
    )
}

/** The question before a token stops: which one, and that the tool using it is cut off for good. */
const RevokeDialog = (props: ConnectAiBaseProps) => {
    const view = props.props
    return (
        <AlertDialog
            title={view.revokeTitle}
            description={view.labels.revokeText}
            confirmLabel={view.labels.revokeConfirm}
            cancelLabel={view.labels.revokeKeep}
            isOpen={view.isRevokeOpen}
            onOpenChange={(isOpen) => {
                if (!isOpen) props.on.closeRevoke()
            }}
            onConfirm={props.on.confirmRevoke}
            onCancel={props.on.closeRevoke}
        />
    )
}

/** How each assistant is set up and what it may see: read now and then, each answer on its closed row. */
const Support = (props: ConnectAiBaseProps) => {
    const view = props.props
    const summaries: Readonly<Record<string, string>> = {
        claude: view.labels.claudeSummary,
        codex: view.labels.codexSummary,
        chatgpt: view.labels.chatgptSummary,
    }
    const copyWords = { copy: view.labels.copy, copied: view.labels.copied, copyError: view.labels.copyFailed }
    return (
        <>
            <Section title={view.labels.guidesTitle} headingLevel={2}>
                <Accordion
                    label={view.labels.guidesTitle}
                    items={view.guides.map((guide) => ({
                        id: guide.id,
                        title: guide.title,
                        summary: summaries[guide.id],
                        content: <StepRows steps={guide.steps} copy={copyWords} />,
                    }))}
                />
            </Section>
            <Accordion
                label={view.labels.canTitle}
                headingLevel={2}
                items={[
                    {
                        id: "boundary",
                        title: view.labels.canTitle,
                        summary: view.labels.boundarySummary,
                        content: (
                            <DescriptionList
                                layout="stacked"
                                isDivided
                                items={[
                                    { id: "can", term: view.labels.canTitle, description: view.labels.canText },
                                    {
                                        id: "cannot",
                                        term: view.labels.cannotTitle,
                                        description: view.labels.cannotText,
                                    },
                                    { id: "sign-in", term: view.labels.oauthTitle, description: view.labels.oauthNote },
                                ]}
                            />
                        ),
                    },
                ]}
            />
        </>
    )
}

/**
 * The connect screen, one column: a new token first while it shows, the address, the tokens, then the setup steps and the
 * limits of the AI folded. Making a token is the page command; an empty list holds it itself.
 */
export const ConnectAiBase = (props: ConnectAiBaseProps) => {
    const view = props.props
    const hasNoToken = "items" in view.tokens && view.tokens.items.length === 0
    return (
        <Page
            measure="reading"
            header={{
                breadcrumbs: "root",
                title: view.labels.pageHeading,
                meta: view.labels.pageSub,
                ...(hasNoToken
                    ? {}
                    : {
                          actions: (
                              <Button variant="primary" startGlyph="plus" onPress={() => props.on.openCreate(true)}>
                                  {view.labels.create}
                              </Button>
                          ),
                      }),
            }}
        >
            <Stack gap="region">
                <CreatedToken {...props} />
                <Endpoint {...props} />
                <Stack gap="inline">
                    <Tokens {...props} />
                    {view.notice === "" ? null : <Alert tone="negative" title={view.notice} />}
                </Stack>
                <Support {...props} />
            </Stack>
            <CreateDialog {...props} />
            <RevokeDialog {...props} />
        </Page>
    )
}

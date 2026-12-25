import {
    Accordion,
    AlertDialog,
    Button,
    Cluster,
    CopyField,
    FileDropzone,
    Form,
    Input,
    Page,
    Section,
    Select,
    Stack,
    Switch,
    Text,
} from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import {
    CV_LINK_PLACEHOLDER,
    IDENTITY_PLACEHOLDER,
    type DataSlot,
    type ProfileCvLinkView,
    type ProfileHubLabels,
    type ProfileIdentityView,
    type SlotLabels,
} from "@/modules/types"

interface ProfileEditGoalOption {
    readonly id: string
    readonly label: string
    readonly description?: string
}

const GOAL_PLACEHOLDER: ReadonlyArray<ProfileEditGoalOption> = []

interface ProfileEditGoal {
    readonly label: string
    readonly hint: string
    readonly placeholder: string
    readonly options: DataSlot<ReadonlyArray<ProfileEditGoalOption>>
    readonly value: string | null
}

interface ProfileEditData {
    readonly labels: ProfileHubLabels
    readonly slotLabels: SlotLabels
    readonly identity: DataSlot<ProfileIdentityView>
    readonly cvLink: DataSlot<ProfileCvLinkView>
    readonly nameIdentity: DataSlot<ProfileIdentityView>
    readonly nameError: string
    readonly goal: ProfileEditGoal
    readonly accept: string
    readonly isSaving: boolean
    readonly isUploading: boolean
    readonly isRemoving: boolean
    readonly canSave: boolean
    readonly isRemoveOpen: boolean
}

interface ProfileEditHandlers {
    readonly changeName: (value: string) => void
    readonly changeGoal: (value: string | null) => void
    readonly save: () => void
    readonly cancel: () => void
    readonly uploadAvatar: (file: File) => void
    readonly askRemove: () => void
    readonly cancelRemove: () => void
    readonly confirmRemove: () => Promise<void>
    readonly setPublic: (isPublic: boolean) => void
    readonly retry: () => void
}

/** Props for {@link ProfileEditBase}. */
export type ProfileEditBaseProps = {
    readonly props: ProfileEditData
    readonly on: ProfileEditHandlers
}

const AvatarSection = (props: ProfileEditBaseProps) => {
    const { labels, slotLabels, accept, isUploading, isRemoving } = props.props
    return (
        <SlotView
            scope="page"
            slot={props.props.identity}
            placeholder={IDENTITY_PLACEHOLDER}
            labels={slotLabels}
            onRetry={props.on.retry}
            render={(identity, isLoading) => (
                <Section title={labels.avatarTitle} headingLevel={2} isLoading={isLoading}>
                    <Cluster gap="inline" align="center" wrap>
                        <FileDropzone
                            label={labels.avatarLabel}
                            isLabelHidden
                            prompt={isUploading ? labels.uploading : labels.avatarHint}
                            image={{
                                src: identity.avatarUrl,
                                alt: labels.avatarLabel,
                                labels: { choose: labels.upload, change: labels.uploadAnother, drop: labels.drop },
                            }}
                            accept={accept}
                            isDisabled={isUploading}
                            {...(labels.issue === "" ? {} : { errorMessage: labels.issue })}
                            onFilesChange={(files) => {
                                const [file] = files
                                if (file !== undefined) props.on.uploadAvatar(file)
                            }}
                        />
                        {identity.avatarUrl === null ? null : (
                            <Button
                                variant="danger"
                                isPending={isRemoving}
                                isDisabled={isUploading}
                                onPress={props.on.askRemove}
                            >
                                {labels.remove}
                            </Button>
                        )}
                    </Cluster>
                </Section>
            )}
        />
    )
}

/** What the form of the learner's name and target path needs beyond the page. */
type IdentityFormProps = ProfileEditBaseProps & {
    readonly identity: typeof IDENTITY_PLACEHOLDER
    readonly isLoading: boolean
}

/** The learner's name and target path; Enter in the name saves like the page's own command. */
const IdentityForm = (props: IdentityFormProps) => {
    const { labels, slotLabels } = props.props
    return (
        <Form
            label={labels.identityTitle}
            isPending={props.props.isSaving}
            onSubmit={() => {
                if (props.props.canSave) props.on.save()
            }}
        >
            <Input
                id="profile-display-name"
                name="displayName"
                label={labels.nameLabel}
                placeholder={labels.namePlaceholder}
                description={`${props.identity.nameCount} · ${labels.nameHint}`}
                value={props.identity.nameValue}
                onValueChange={props.on.changeName}
                {...(props.props.nameError === "" ? {} : { isInvalid: true, errorMessage: props.props.nameError })}
            />
            <SlotView
                forbidden="hide"
                slot={props.props.goal.options}
                placeholder={GOAL_PLACEHOLDER}
                labels={slotLabels}
                onRetry={props.on.retry}
                render={(options, isGoalLoading) => (
                    <Select
                        label={props.props.goal.label}
                        description={props.props.goal.hint}
                        placeholder={props.props.goal.placeholder}
                        options={options}
                        value={props.props.goal.value}
                        onValueChange={props.on.changeGoal}
                        isLoading={props.isLoading || isGoalLoading}
                    />
                )}
            />
        </Form>
    )
}

const NameSection = (props: ProfileEditBaseProps) => {
    const { labels, slotLabels } = props.props
    return (
        <SlotView
            forbidden="hide"
            slot={props.props.nameIdentity}
            placeholder={IDENTITY_PLACEHOLDER}
            labels={slotLabels}
            onRetry={props.on.retry}
            render={(identity, isLoading) => (
                <Section title={labels.identityTitle} headingLevel={2} isLoading={isLoading}>
                    <IdentityForm {...props} identity={identity} isLoading={isLoading} />
                </Section>
            )}
        />
    )
}

/** The answer of the closed CV link row: none yet, open to others, or private. */
const cvLinkSummaryOf = (link: ProfileCvLinkView, labels: ProfileHubLabels): string => {
    if (link.verifiedCount === 0) return labels.cvLinkNone
    return link.isPublic ? labels.cvLinkPublic : labels.cvLinkPrivate
}

/** The CV link is support for this profile, not part of what Save sends: it stands closed and its row says whether it is public. */
const CvLinkSection = (props: ProfileEditBaseProps) => {
    const { labels, slotLabels } = props.props
    return (
        <SlotView
            slot={props.props.cvLink}
            placeholder={CV_LINK_PLACEHOLDER}
            labels={slotLabels}
            forbidden="hide"
            onRetry={props.on.retry}
            render={(link, isLoading) => (
                <Section ariaLabel={labels.cvLinkTitle} isLoading={isLoading}>
                    <Accordion
                        label={labels.cvLinkTitle}
                        headingLevel={2}
                        items={[
                            {
                                id: "cv-link",
                                title: labels.cvLinkTitle,
                                summary: cvLinkSummaryOf(link, labels),
                                content:
                                    link.verifiedCount === 0 ? (
                                        <Text tone="muted">{labels.cvLinkEmpty}</Text>
                                    ) : (
                                        <Stack gap="inline">
                                            <CopyField
                                                label={labels.cvLinkLabel}
                                                isLabelHidden
                                                value={link.url}
                                                copyLabel={labels.cvLinkCopy}
                                                copiedLabel={labels.cvLinkCopied}
                                                copyErrorLabel={labels.cvLinkCopyError}
                                            />
                                            <Switch
                                                label={labels.cvLinkSwitch}
                                                description={labels.cvLinkSwitchHint}
                                                isSelected={link.isPublic}
                                                onSelectedChange={props.on.setPublic}
                                            />
                                        </Stack>
                                    ),
                            },
                        ]}
                    />
                </Section>
            )}
        />
    )
}

/** Draws the profile editor ("Profile / Edit"): avatar picker, display name and goal fields, CV link, and remove dialog. */
export const ProfileEditBase = (props: ProfileEditBaseProps) => {
    const { labels, canSave, isSaving, isRemoveOpen } = props.props
    return (
        <Page
            measure="narrow"
            header={{
                title: labels.editTitle,
                titleScale: "standard",
                ...(labels.editMeta === undefined ? {} : { meta: labels.editMeta }),
                breadcrumbs: {
                    label: labels.crumbLabel,
                    items: [
                        { id: "profile", label: labels.crumbProfile, href: labels.profileHref },
                        { id: "edit", label: labels.crumbEdit },
                    ],
                },
                actions: (
                    <Cluster gap="inline" align="center">
                        <Button variant="border" onPress={props.on.cancel}>
                            {labels.cancel}
                        </Button>
                        <Button variant="primary" isDisabled={!canSave} isPending={isSaving} onPress={props.on.save}>
                            {labels.saveChanges}
                        </Button>
                    </Cluster>
                ),
            }}
        >
            <Stack gap="region">
                <AvatarSection {...props} />
                <NameSection {...props} />
                <CvLinkSection {...props} />
            </Stack>
            <AlertDialog
                title={labels.removeTitle}
                description={labels.removeText}
                tone="negative"
                confirmLabel={labels.removeConfirm}
                cancelLabel={labels.removeKeep}
                isOpen={isRemoveOpen}
                onOpenChange={(isOpen) => {
                    if (!isOpen) props.on.cancelRemove()
                }}
                onConfirm={props.on.confirmRemove}
                onCancel={props.on.cancelRemove}
            />
        </Page>
    )
}

import {
    Accordion,
    Alert,
    Button,
    Cluster,
    CopyField,
    Form,
    Input,
    Page,
    RadioGroup,
    Section,
    Stack,
    Text,
} from "@starci/grammar/common"
import { SecretCopy } from "@starci-next/ui"
import type { ProjectChoice, ProjectNewLabels, ProjectNewState, ProjectCreatedView } from "@/modules/types"

interface ProjectNewData {
    readonly labels: ProjectNewLabels
    readonly projectsHref: string
    readonly kinds: ReadonlyArray<ProjectChoice>
    readonly tracks: ReadonlyArray<ProjectChoice>
    readonly state: ProjectNewState
    readonly isCreating: boolean
    /** That the created project lacks its deploy address; undefined when it does not. */
    readonly deployedProblem: string | undefined
    /** What is wrong with the repo address, said under its field; undefined when nothing is. */
    readonly repoProblem: string | undefined
    /** That the project still needs a name, said under its field once create is pressed; undefined when nothing is. */
    readonly nameProblem: string | undefined
    readonly created: ProjectCreatedView | undefined
}

interface ProjectNewHandlers {
    readonly set: (key: keyof ProjectNewState, value: string) => void
    readonly submit: () => void
}

/** Props for {@link ProjectNewBase}. */
export type ProjectNewBaseProps = {
    readonly props: ProjectNewData
    readonly on: ProjectNewHandlers
}

/** What a text field of the form needs. */
type FieldProps = {
    readonly id: keyof ProjectNewState
    readonly label: string
    readonly description?: string
    readonly placeholder?: string
    readonly problem?: string | undefined
    /** The one field the project cannot be created without: marked as asked for, the others stay unmarked. */
    readonly isRequired?: boolean
    readonly props: ProjectNewBaseProps["props"]
    readonly on: ProjectNewBaseProps["on"]
}

/** One text field of the form. */
const TextField = (props: FieldProps) => (
    <Input
        id={`project-${props.id}`}
        name={props.id}
        label={props.label}
        kind="text"
        value={props.props.state[props.id]}
        isDisabled={props.props.isCreating}
        onValueChange={(value) => props.on.set(props.id, value)}
        isInvalid={props.problem !== undefined}
        errorMessage={props.problem}
        {...(props.isRequired === true ? { isRequired: true } : {})}
        {...(props.description === undefined ? {} : { description: props.description })}
        {...(props.placeholder === undefined ? {} : { placeholder: props.placeholder })}
    />
)

/** What a choice of the form needs. */
type ChoiceProps = {
    readonly id: keyof ProjectNewState
    readonly label: string
    readonly options: ReadonlyArray<ProjectChoice>
    readonly props: ProjectNewBaseProps["props"]
    readonly on: ProjectNewBaseProps["on"]
}

/** One choice of the form among a few short names, all in sight: one is always chosen. */
const Choice = (props: ChoiceProps) => (
    <RadioGroup
        label={props.label}
        name={`project-${props.id}`}
        options={props.options.map((each) => ({ value: each.id, label: each.label }))}
        value={props.props.state[props.id]}
        onValueChange={(next) => props.on.set(props.id, next)}
        isDisabled={props.props.isCreating}
    />
)

/** The kind of the project: one of two, each with the words that explain it. */
const Kind = (props: FormProps) => (
    <RadioGroup
        label={props.props.labels.kindLabel}
        name="project-kind"
        options={props.props.kinds.map((kind) => ({
            value: kind.id,
            label: kind.label,
            ...(kind.description === undefined ? {} : { description: kind.description }),
        }))}
        value={props.props.state.kind}
        onValueChange={(next) => props.on.set("kind", next)}
        isDisabled={props.props.isCreating}
    />
)

/** What the form needs: the page props and its commands. */
type FormProps = Pick<ProjectNewBaseProps, "props" | "on">

/** The init panel needs: its words, the command that adds the kit, what it adds and, for a created project, the run command. */
type InitPanelProps = {
    readonly labels: ProjectNewLabels
    readonly command: string
    readonly adds: string
    readonly runCommand?: string | undefined
}

/**
 * The form: name, kind (and the agent tool of an agent), the repo, the deploy address, and the create action. The Grammar form
 * spaces the fields (FIELD-3); only the name is asked for, so only it carries the mark; the way out comes first, the create last.
 */
const CreateForm = (props: FormProps) => {
    const { labels, state } = props.props
    return (
        <Form
            label={labels.infoLabel}
            validationBehavior="aria"
            isPending={props.props.isCreating}
            onSubmit={() => props.on.submit()}
        >
            <TextField
                id="name"
                label={labels.name}
                placeholder={labels.namePlaceholder}
                problem={props.props.nameProblem}
                isRequired
                {...props}
            />
            <Kind {...props} />
            {state.kind === "agent" ? (
                <Choice id="track" label={labels.trackLabel} options={props.props.tracks} {...props} />
            ) : null}
            <TextField
                id="repoUrl"
                label={labels.repo}
                placeholder={labels.repoPlaceholder}
                problem={props.props.repoProblem}
                {...props}
            />
            <TextField id="deployedUrl" label={labels.deployed} description={labels.deployedHint} {...props} />
            <Cluster gap="inline" wrap>
                <Button variant="border" href={props.props.projectsHref}>
                    {labels.cancel}
                </Button>
                <Button variant="primary" type="submit" startGlyph="plus" isPending={props.props.isCreating}>
                    {props.props.isCreating ? labels.submitting : labels.submit}
                </Button>
            </Cluster>
        </Form>
    )
}

/** The commands to run in the learner's own repository, each with its copy action, and the line that says what StarCi does and does not touch. */
const InitSteps = (props: InitPanelProps) => (
    <Stack gap="section">
        <CopyField
            label={props.labels.initCommandLabel}
            description={props.adds}
            value={props.command}
            copyLabel={props.labels.copy}
            copiedLabel={props.labels.copied}
            copyErrorLabel={props.labels.copyFailed}
        />
        {props.runCommand === undefined ? null : (
            <CopyField
                label={props.labels.runCommandLabel}
                description={props.labels.runNote}
                value={props.runCommand}
                copyLabel={props.labels.copy}
                copiedLabel={props.labels.copied}
                copyErrorLabel={props.labels.copyFailed}
            />
        )}
        <Text tone="muted">{props.labels.initNote}</Text>
    </Stack>
)

/** What the created section needs: the words, the project just created and the address that was not saved, if any. */
type CreatedProps = {
    readonly labels: ProjectNewLabels
    readonly created: ProjectCreatedView
    readonly problem: string | undefined
}

/** What stands after the create: the secret once, the way into the project and the commands to run next. */
const Created = (props: CreatedProps) => (
    <Stack gap="region">
        <Section title={props.labels.createdTitle} headingLevel={2}>
            {props.problem === undefined ? null : <Alert tone="negative" title={props.problem} />}
            <SecretCopy
                title={props.labels.createdNoticeTitle}
                text={props.labels.createdNoticeText}
                label={props.labels.secretLabel}
                secret={props.created.secret}
                copyLabel={props.labels.copy}
                copiedLabel={props.labels.copied}
                copyErrorLabel={props.labels.copyFailed}
            />
            <Cluster gap="identity" wrap>
                <Button variant="primary" href={props.created.href} endArrow>
                    {props.labels.openProject}
                </Button>
            </Cluster>
        </Section>
        <Section title={props.labels.initTitle} headingLevel={2}>
            <InitSteps
                labels={props.labels}
                command={props.created.initCommand}
                adds={props.labels.initAddsCreated}
                runCommand={props.created.runCommand}
            />
        </Section>
    </Stack>
)

/**
 * Draws the new-project page as one narrow column: the form, then the command of the learner's repository closed below it (the command
 * on the closed row). Once created, the secret stands first and the commands open, with the project id in them.
 */
export const ProjectNewBase = (props: ProjectNewBaseProps) => {
    const { labels, created } = props.props
    return (
        <Page
            measure="narrow"
            header={{
                title: labels.title,
                // the sentence says how to fill the form, so it goes once the project exists
                ...(created === undefined ? { description: labels.description } : {}),
                breadcrumbs: {
                    label: labels.breadcrumbs,
                    items: [
                        { id: "projects", label: labels.projects, href: props.props.projectsHref },
                        { id: "new", label: labels.title },
                    ],
                },
            }}
        >
            {created === undefined ? (
                <Stack gap="region">
                    <CreateForm props={props.props} on={props.on} />
                    <Accordion
                        label={labels.initTitle}
                        items={[
                            {
                                id: "init",
                                title: labels.initTitle,
                                summary: labels.initCommand,
                                content: (
                                    <InitSteps labels={labels} command={labels.initCommand} adds={labels.initAdds} />
                                ),
                            },
                        ]}
                    />
                </Stack>
            ) : (
                <Created labels={labels} created={created} problem={props.props.deployedProblem} />
            )}
        </Page>
    )
}

import {
    Accordion,
    Alert,
    Button,
    Cluster,
    Input,
    Page,
    RadioGroup,
    Section,
    Select,
    Stack,
    Terminal,
    Text,
} from "@starci/grammar/common"

/** One choice of a choice list, with the words that explain it. */
export type ProjectChoice = { readonly id: string; readonly label: string; readonly description?: string }

/** The fixed words of the new-project screen. */
export type ProjectNewLabels = {
    readonly breadcrumbs: string
    readonly projects: string
    readonly title: string
    readonly description: string
    readonly infoLabel: string
    readonly kindLabel: string
    readonly trackLabel: string
    readonly name: string
    readonly repo: string
    readonly namePlaceholder: string
    readonly repoPlaceholder: string
    readonly deployed: string
    readonly deployedHint: string
    readonly submit: string
    readonly submitting: string
    readonly submitNeedsName: string
    readonly cancel: string
    readonly initTitle: string
    readonly initNote: string
    readonly initLog: ReadonlyArray<string>
    readonly createdTitle: string
    readonly createdText: string
    readonly secretLabel: string
    readonly copy: string
    readonly copied: string
    readonly openProject: string
}

/** What the form holds. */
export type ProjectNewState = {
    readonly name: string
    readonly kind: string
    readonly track: string
    readonly repoUrl: string
    readonly deployedUrl: string
}

/** The project just created, already in words: the secret shown once and where the project opens. */
export type ProjectCreatedView = { readonly secret: string; readonly href: string }

interface ProjectNewData {
    readonly labels: ProjectNewLabels
    readonly projectsHref: string
    readonly kinds: ReadonlyArray<ProjectChoice>
    readonly tracks: ReadonlyArray<ProjectChoice>
    readonly state: ProjectNewState
    readonly isCreating: boolean
    readonly issueWords: string
    /** What is wrong with the repo address, said under its field; undefined when nothing is. */
    readonly repoProblem: string | undefined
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

/** One choice of the form as a dropdown: one is always chosen. */
const Choice = (props: ChoiceProps) => (
    <Select
        label={props.label}
        options={props.options.map((each) => ({ id: each.id, label: each.label }))}
        value={props.props.state[props.id]}
        onValueChange={(next) => {
            if (next !== null) props.on.set(props.id, next)
        }}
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

/** The init panel needs: its words and the project name typed so far. */
type InitPanelProps = { readonly labels: ProjectNewLabels; readonly name: string }

/** The form: name, kind (and the agent tool of an agent), the repo, the deploy address, and the create action. */
const Form = (props: FormProps) => {
    const { labels, state } = props.props
    return (
        <Section ariaLabel={labels.infoLabel}>
            <TextField id="name" label={labels.name} placeholder={labels.namePlaceholder} {...props} />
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
            {props.props.issueWords === "" ? null : <Alert tone="negative" title={props.props.issueWords} />}
            <Cluster gap="inline" wrap>
                <Button
                    variant="primary"
                    startGlyph="plus"
                    isPending={props.props.isCreating}
                    isDisabled={state.name.trim() === "" || props.props.isCreating}
                    disabledReason={props.props.isCreating ? labels.submitting : labels.submitNeedsName}
                    onPress={props.on.submit}
                >
                    {props.props.isCreating ? labels.submitting : labels.submit}
                </Button>
                <Button variant="border" href={props.props.projectsHref}>
                    {labels.cancel}
                </Button>
            </Cluster>
            {state.name.trim() === "" && !props.props.isCreating ? (
                <Text role="caption">{labels.submitNeedsName}</Text>
            ) : null}
        </Section>
    )
}

/** The commands to run in the learner's own repository, as a terminal, and the line that says what StarCi does and does not touch. */
const InitSteps = (props: InitPanelProps) => (
    <Stack gap="inline">
        <Terminal
            label={props.labels.initTitle}
            lines={props.labels.initLog.map((line) =>
                line.replaceAll("{name}", props.name.trim() === "" ? "my-project" : props.name.trim()),
            )}
        />
        <Text tone="muted">{props.labels.initNote}</Text>
    </Stack>
)

/** What the created section needs: the words, the project just created and the refusal of the address, if any. */
type CreatedProps = {
    readonly labels: ProjectNewLabels
    readonly created: ProjectCreatedView
    readonly issueWords: string
    readonly name: string
}

/** What stands after the create: the secret once, the way into the project and the commands to run next. */
const Created = (props: CreatedProps) => (
    <Stack gap="region">
        <Section title={props.labels.createdTitle} headingLevel={2}>
            {props.issueWords === "" ? null : <Alert tone="negative" title={props.issueWords} />}
            <Alert tone="informative" title={props.labels.createdText} />
            <Input
                id="project-secret"
                name="secret"
                label={props.labels.secretLabel}
                kind="text"
                value={props.created.secret}
                isReadOnly
                isCopyable
                copyLabel={props.labels.copy}
                copiedLabel={props.labels.copied}
            />
            <Cluster gap="identity" wrap>
                <Button variant="primary" href={props.created.href}>
                    {props.labels.openProject}
                </Button>
            </Cluster>
        </Section>
        <Section title={props.labels.initTitle} headingLevel={2}>
            <InitSteps labels={props.labels} name={props.name} />
        </Section>
    </Stack>
)

/**
 * Draws the new-project page as one narrow column: the form, then the commands of the learner's repository closed below it (their first
 * line on the closed row). Once created, the secret stands first and the commands open.
 */
export const ProjectNewBase = (props: ProjectNewBaseProps) => {
    const { labels, state, created } = props.props
    const command = labels.initLog[0]?.replace(/^\$ /, "").replaceAll("{name}", state.name.trim() || "my-project")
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
                    <Form props={props.props} on={props.on} />
                    <Accordion
                        label={labels.initTitle}
                        items={[
                            {
                                id: "init",
                                title: labels.initTitle,
                                summary: command ?? "",
                                content: <InitSteps labels={labels} name={state.name} />,
                            },
                        ]}
                    />
                </Stack>
            ) : (
                <Created labels={labels} created={created} issueWords={props.props.issueWords} name={state.name} />
            )}
        </Page>
    )
}
